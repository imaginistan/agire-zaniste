/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The offline lexicon (content/lexicon.json): basic teaching vocabulary — colours, numbers,
 * animals, food, family, body, nature, objects, and starter science and AI terms (matter, light
 * and sound, living things, artificial intelligence) — for every learnable language (Kurmanji,
 * Sorani, Zazaki, Arabic, Persian, Turkish, English), each word tied to a picture. The same table
 * gives a taught word and its meaning in the interface language. It ships with the app, so the teacher workshop can build lessons with no
 * network and no AI at all, and the structured input can add pictures to words automatically.
 */
import lexiconJson from "@content/lexicon.json";
import type { Lesson, LessonType } from "@/content/schema/lesson.schema";
import type { Level } from "@/content/schema/levels";
import { parseLesson } from "@/content/schema/lesson.schema";
import { lexiconSchema, type LexiconConcept } from "@/content/schema/lexicon.schema";
import { tokenize } from "@/engine/reader";

export const lexicon = lexiconSchema.parse(lexiconJson);

/**
 * Letters that different keyboards produce for the same letter of a language. Unicode NFC/NFKC
 * does not unify them (checked: "كيف" and "کیف" stay different), so a Sorani word typed on an
 * Arabic keyboard would miss the lexicon. Each map sends the foreign form to the form the
 * language's own lexicon uses; both sides of every lookup go through it, so it stays consistent.
 *
 * Deliberately NOT folded: Sorani ه (h) and ە (e) are different letters, and Arabic ى
 * (alef maqsura) is not Arabic ي. A miss is honest; a wrong merge would teach the wrong word.
 */
const LETTER_FOLD: Record<string, Record<string, string>> = {
  "ku-sorani": { "ي": "ی", "ى": "ی", "ك": "ک", "ھ": "ه" },
  fa: { "ي": "ی", "ى": "ی", "ك": "ک" },
  ar: { "ی": "ي", "ک": "ك" },
};

/** Tatweel (kashida), Arabic vowel marks and the dagger alef: never part of a lexicon spelling. */
const ARABIC_DECORATION = /[ـً-ٰٟ]/g;

/**
 * Case rules by language. Zazaki and Turkish use the pair I/ı and İ/i; Kurmanji has no dotless ı,
 * so its "I" is a plain "i". `toLocaleLowerCase()` with no argument follows the device language
 * instead, which would change the answer for the same text on different phones.
 */
function lowerCase(text: string, language: string): string {
  return language === "ku-zazaki" || language === "tr" ? text.toLocaleLowerCase("tr") : text.toLowerCase();
}

/**
 * Case-, keyboard- and diacritic-tolerant key, so "Sor", "sor " and "SOR" find the same word and
 * a Sorani word typed with Arabic ي/ك finds the entry written with ی/ک.
 */
export function lexiconKey(word: string, language: string): string {
  const folds = LETTER_FOLD[language];
  let out = lowerCase(word.trim().normalize("NFC"), language);
  if (folds) out = out.replace(ARABIC_DECORATION, "").replace(/[ىيكھیک]/g, (ch) => folds[ch] ?? ch);
  return out.normalize("NFC");
}

const byWord = new Map<string, LexiconConcept>();
for (const concept of lexicon.concepts) {
  for (const [lang, word] of Object.entries(concept.words)) byWord.set(`${lang}|${lexiconKey(word, lang)}`, concept);
}

/** Every language the lexicon has words in, sorted by code. */
export const LEXICON_LANGUAGES: string[] = [...new Set(lexicon.concepts.flatMap((c) => Object.keys(c.words)))].sort();

export function lookupWord(word: string, language: string): LexiconConcept | undefined {
  return byWord.get(`${language}|${lexiconKey(word, language)}`);
}

/**
 * Common endings and prefixes, longest first, that a word in running text may carry: case and
 * definiteness endings in Kurmanji/Zazaki, Sorani definite/plural endings, the Arabic article and
 * clinging conjunctions, Persian plurals. Deliberately small: a miss shows "not in the dictionary
 * yet", which is honest; a wrong stem would teach the wrong word.
 */
const AFFIXES: Record<string, { prefixes: string[]; suffixes: string[] }> = {
  "ku-kurmanji": { prefixes: [], suffixes: ["ekê", "ekî", "eke", "ên", "an", "ek", "yê", "ya", "yan", "ê", "a", "î", "e"] },
  "ku-zazaki": { prefixes: [], suffixes: ["anê", "an", "ê", "î", "e", "a"] },
  "ku-sorani": { prefixes: [], suffixes: ["ەکان", "ەکەی", "ەکە", "یەک", "ێک", "کان", "کە", "ان", "ی"] },
  ar: { prefixes: ["وال", "بال", "فال", "ال", "و", "ب", "ف"], suffixes: ["ات", "ة"] },
  fa: { prefixes: [], suffixes: ["\u200cهای", "\u200cها", "های", "ها", "ی"] },
  // Turkish plural and accusative/possessive endings; English plural. Hits are still checked
  // against the lexicon, so a wrong cut only finds nothing.
  tr: { prefixes: [], suffixes: ["leri", "ları", "ler", "lar", "yı", "yi", "yu", "yü", "ı", "i", "u", "ü"] },
  en: { prefixes: [], suffixes: ["es", "s"] },
};

/** Letters and in-word marks only: strips punctuation and quotes a tapped word may carry. */
export function cleanToken(token: string): string {
  return token.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}\u200c]+$/gu, "");
}

/**
 * Finds the lexicon concept for a word as it appears in a sentence ("pisîkê", "پشیلەکە",
 * "القطة"): the exact word first, then with one known prefix and/or suffix removed.
 */
export function findWord(token: string, language: string): LexiconConcept | undefined {
  const word = cleanToken(token);
  if (!word) return undefined;
  const exact = lookupWord(word, language);
  if (exact) return exact;
  const { prefixes, suffixes } = AFFIXES[language] ?? { prefixes: [], suffixes: [] };
  const lower = lexiconKey(word, language);
  const stems = new Set<string>();
  for (const p of ["", ...prefixes]) {
    if (p && !lower.startsWith(p)) continue;
    const rest = lower.slice(p.length);
    stems.add(rest);
    for (const s of suffixes) if (rest.endsWith(s)) stems.add(rest.slice(0, -s.length));
  }
  for (const stem of stems) {
    if (stem.length < 2) continue;
    const hit = lookupWord(stem, language) ?? (language === "ar" ? lookupWord(`${stem}ة`, language) : undefined);
    if (hit) return hit;
  }
  return undefined;
}

/** True when some word of `text` (in `language`) is in the lexicon with a word in `locale` (tap-a-word can explain it). */
export function textHasMeaning(text: string, language: string, locale: string): boolean {
  return tokenize(text).some((t) => {
    if (!t.word) return false;
    const concept = findWord(t.text, language);
    return !!concept && !!meaningIn(concept, locale, language);
  });
}

/** Picture for a word the teacher typed, if the lexicon knows it. */
export function emojiForWord(word: string, language: string): string | undefined {
  return lookupWord(word, language)?.emoji;
}

/** True when the word is a draft technical term a native speaker and a subject expert must confirm. */
export function needsExpert(concept: LexiconConcept, language: string): boolean {
  return concept.needsExpert?.includes(language) ?? false;
}

/**
 * The meaning of a concept for a child whose interface is `locale` while learning `learned`: the
 * word in the interface language. Nothing when both are the same language (the picture is the
 * meaning) or when the interface language has no word yet — never a third language.
 */
export function meaningIn(concept: LexiconConcept, locale: string, learned: string): string | undefined {
  return locale === learned ? undefined : concept.words[locale];
}

/**
 * Lexicon categories that have at least three words in `language`. `label` is the category name in
 * that language, or undefined when nobody has written it yet (never another language's label).
 */
export function categoriesFor(language: string) {
  return lexicon.categories
    .map((category) => ({
      ...category,
      label: category.labels[language] as string | undefined,
      concepts: lexicon.concepts.filter((c) => c.category === category.id && c.words[language]),
    }))
    .filter((c) => c.concepts.length >= 3);
}

export interface TemplateRequest {
  language: string;
  level: Level;
  type: LessonType;
  /** One category for vocabulary/memory/song; two for sort (two baskets). */
  categories: string[];
  contributorName?: string;
  today: string;
  /** The teacher's interface language: category names in it go into the lesson's translation layer. */
  uiLocale?: string;
}

/** Deterministic pick so the same request always builds the same lesson. */
function pick<T>(items: T[], count: number, seed: number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const j = seed % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.slice(0, count);
}

const PER_LEVEL: Record<Level, number> = { 1: 5, 2: 8, 3: 10 };

/**
 * Builds a playable lesson from the lexicon alone: no network, no AI. Vocabulary becomes
 * "hear the word, tap the picture", memory pairs word ↔ picture, sort uses two categories as
 * baskets, song reads the words as a chant. Everything is marked needsReview.
 */
export function lessonFromLexicon(req: TemplateRequest): { ok: true; lesson: Lesson } | { ok: false; errors: string[] } {
  const cats = categoriesFor(req.language);
  const chosen = req.categories.map((id) => cats.find((c) => c.id === id)).filter((c): c is (typeof cats)[number] => !!c);
  if (chosen.length === 0) return { ok: false, errors: ["error.noLexiconWords"] };
  const word = (c: LexiconConcept) => c.words[req.language]!;
  const count = PER_LEVEL[req.level];
  const seed = [...req.categories.join(","), ...req.language].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const type: LessonType = req.type === "sort" && chosen.length < 2 ? "vocabulary" : ["vocabulary", "memory", "sort", "song"].includes(req.type) ? req.type : "vocabulary";
  // The category name in the learned language; where nobody has written it yet, the first words
  // of the lesson themselves (taught text, nothing invented).
  const title = chosen.map((c) => c.label ?? c.concepts.slice(0, 3).map(word).join(", ")).join(" · ");
  const translatedTitle = req.uiLocale && req.uiLocale !== req.language && chosen.every((c) => c.labels[req.uiLocale!]) ? chosen.map((c) => c.labels[req.uiLocale!]).join(" · ") : undefined;

  let items: Lesson["items"];
  let groups: Lesson["groups"];
  if (type === "sort") {
    const [a, b] = chosen;
    groups = [a, b].map((c) => ({ id: c.id, label: c.label ?? word(c.concepts[0]), emoji: c.emoji }));
    items = [...pick(a.concepts, Math.ceil(count / 2), seed), ...pick(b.concepts, Math.floor(count / 2), seed + 7)].map((c) => ({
      id: c.id,
      prompt: { text: word(c), emoji: c.emoji, audioUrl: null },
      group: c.category,
    }));
  } else {
    const concepts = pick(chosen[0].concepts, Math.min(count, chosen[0].concepts.length), seed);
    if (type === "memory") {
      items = concepts.slice(0, 6).map((c) => ({ id: c.id, prompt: { text: word(c), audioUrl: null }, match: { emoji: c.emoji, audioUrl: null } }));
    } else if (type === "song") {
      items = concepts.map((c) => ({ id: c.id, prompt: { text: word(c), emoji: c.emoji, audioUrl: null } }));
    } else {
      items = concepts.map((c, i) => {
        const others = concepts.filter((o) => o !== c);
        const distractors = pick(others, req.level === 1 ? 1 : 2, seed + i);
        const choices = pick([c, ...distractors], distractors.length + 1, seed + i * 31);
        return {
          id: c.id,
          prompt: { text: word(c), audioUrl: null },
          options: choices.map((o, j) => ({ id: `o${j + 1}`, emoji: o.emoji, audioUrl: null })),
          correctOptionId: `o${choices.indexOf(c) + 1}`,
        };
      });
    }
  }

  return parseLesson({
    schemaVersion: "1.0",
    id: `ferheng-${req.categories.join("-")}-${type}`,
    language: req.language,
    level: req.level,
    type,
    subject: chosen[0].subject ?? "language",
    ...(groups ? { groups } : {}),
    title,
    description: title,
    contributor: { name: req.contributorName?.trim() || "—" },
    license: "CC-BY-SA-4.0",
    version: 1,
    createdAt: req.today,
    needsReview: true,
    rewards: { starsPerCorrect: 2, bonusForPerfect: 3 },
    items,
    ...(translatedTitle
      ? {
          translations: {
            [req.uiLocale!]: {
              title: translatedTitle,
              description: translatedTitle,
              ...(groups && chosen.every((c) => c.labels[req.uiLocale!]) ? { groups: Object.fromEntries(chosen.slice(0, 2).map((c) => [c.id, c.labels[req.uiLocale!]])) } : {}),
            },
          },
        }
      : {}),
  });
}
