/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Spelling help for the workbench's "unknown words" flag, on top of a Hunspell dictionary that is
 * read somewhere else (a Web Worker, src/lib/spelling). Everything here is pure:
 *
 *  - `spellingForm`: the form of a word the dictionary is asked about (one apostrophe, one letter
 *    per Arabic-script letter, no joiners);
 *  - `SpellVerdicts`: what the dictionary said about each form so far. The worker answers a moment
 *    after a word is asked about, but a check must answer at once, so a word nobody has answered
 *    yet counts as known: a flag may appear a moment late, never early;
 *  - `dictionaryWordChecker`: the "full" `WordChecker` of words.ts for one language, backed by those
 *    verdicts, with the offline lexicon as a second opinion. Where no dictionary has loaded, the
 *    lexicon checker alone is used (`wordCheckerFor`);
 *  - the words a flag must never be raised about: the translator's own list ("words I use"), words
 *    already approved elsewhere in the project, glossary words (`isExempt`).
 *
 * The flag is advice. A word the dictionary does not know is often just a word the volunteers'
 * list lacks, so nothing here ever blocks, rewrites or hides the translator's text.
 */
import type { GlossaryEntry } from "@/engine/translation/glossary";
import { fold, wordsOf } from "@/engine/translation/text";
import type { WordChecker } from "@/engine/translation/words";

/** Most words a project may keep in its own list, and the longest one. */
export const MAX_USED_WORDS = 2000;
export const MAX_USED_WORD = 60;

const ARABIC_SCRIPT = /[؀-ۿ]/;
// Arabic keyboard variants of Persian/Kurdish letters, then joiners, tatweel and vowel marks.
const ARABIC_VARIANTS: Record<string, string> = { "ي": "ی", "ى": "ی", "ك": "ک", "ھ": "ه" };
const ARABIC_NOISE = /[‌‍ـً-ٰٟ]/g;

/** The form a dictionary is asked about: NFC, one kind of apostrophe, Arabic keyboard variants unified, joiners dropped. */
export function spellingForm(word: string): string {
  let w = word.normalize("NFC").replace(/[’‘ʼ´]/g, "'");
  if (ARABIC_SCRIPT.test(w)) w = w.replace(ARABIC_NOISE, "").replace(/[يىكھ]/g, (c) => ARABIC_VARIANTS[c] ?? c);
  return w.normalize("NFC");
}

/** Whether a word has anything a dictionary could judge: letters, no digits, at least two characters. */
export function isCheckable(word: string): boolean {
  return word.length >= 2 && /\p{L}/u.test(word) && !/\p{N}/u.test(word);
}

/** What the dictionary said about forms, so far. */
export class SpellVerdicts {
  private readonly said = new Map<string, boolean>();

  /** true: a word of the language; false: not in the dictionary; undefined: not answered yet. */
  get(form: string): boolean | undefined {
    return this.said.get(form);
  }

  set(form: string, known: boolean): void {
    this.said.set(form, known);
  }

  get size(): number {
    return this.said.size;
  }

  clear(): void {
    this.said.clear();
  }
}

export interface DictionaryWordCheckerOptions {
  language: string;
  verdicts: SpellVerdicts;
  /** The offline lexicon: a word it knows is never reported, whatever the dictionary says. */
  lexicon?: WordChecker;
  /** Called with a form nobody has answered yet, so it can be sent to the dictionary. */
  ask?: (form: string) => void;
}

/** The "full" word checker of one language, backed by a spelling dictionary's verdicts. */
export function dictionaryWordChecker(options: DictionaryWordCheckerOptions): WordChecker {
  const { language, verdicts, lexicon, ask } = options;
  return {
    coverage: "full",
    covers: (l) => l === language,
    known: (word, l) => {
      if (l !== language || !isCheckable(word)) return true;
      if (lexicon?.covers(l) && lexicon.known(word, l)) return true;
      const form = spellingForm(word);
      const said = verdicts.get(form);
      if (said !== undefined) return said;
      // Nobody has answered yet: it counts as known now, and the answer will come.
      ask?.(form);
      return true;
    },
  };
}

/** The checker to use: the dictionary's when it has loaded for this language, the lexicon's otherwise. */
export function wordCheckerFor(language: string, dictionary: WordChecker | undefined, lexicon: WordChecker): WordChecker {
  return dictionary && dictionary.covers(language) ? dictionary : lexicon;
}

/** Every checkable word of the texts, as forms, each once: what to ask a dictionary when it has just loaded. */
export function formsOf(texts: Iterable<string>, limit = 50_000): string[] {
  const forms = new Set<string>();
  for (const text of texts) {
    for (const w of wordsOf(text)) {
      if (isCheckable(w)) forms.add(spellingForm(w));
      if (forms.size >= limit) return [...forms];
    }
  }
  return [...forms];
}

/** A word as it is kept in "words I use": folded for its language, so "Bêhn" and "bêhn" are one word. */
export function usedWordKey(word: string, language: string): string {
  return fold(spellingForm(word), language).slice(0, MAX_USED_WORD);
}

/** Adds words to the project's own list; those already in it, not checkable or beyond the limit are left out. Order kept. */
export function addUsedWords(list: readonly string[] | undefined, words: readonly string[], language: string): string[] {
  const out = [...(list ?? [])];
  const have = new Set(out);
  for (const w of words) {
    const key = usedWordKey(w, language);
    if (!key || !isCheckable(key) || have.has(key) || out.length >= MAX_USED_WORDS) continue;
    have.add(key);
    out.push(key);
  }
  return out;
}

export function removeUsedWord(list: readonly string[] | undefined, word: string, language: string): string[] {
  const key = usedWordKey(word, language);
  return (list ?? []).filter((w) => w !== key);
}

/** Folded words of the segments the translator approved (or a second reader reviewed): word → the first two segment ids. */
export type ApprovedWords = ReadonlyMap<string, readonly string[]>;

export function approvedWordIndex(segments: readonly { id: string }[], work: Readonly<Record<string, { target: string; status: string } | undefined>>, language: string): ApprovedWords {
  const index = new Map<string, string[]>();
  for (const s of segments) {
    const w = work[s.id];
    if (!w || (w.status !== "approved" && w.status !== "reviewed")) continue;
    for (const word of wordsOf(w.target)) {
      const key = fold(word, language);
      const ids = index.get(key);
      if (!ids) index.set(key, [s.id]);
      else if (ids.length < 2 && !ids.includes(s.id)) ids.push(s.id);
    }
  }
  return index;
}

export interface ExemptionInputs {
  language: string;
  segmentId: string;
  /** The project's own list ("words I use"), as kept (`usedWordKey`). */
  used?: ReadonlySet<string>;
  approved?: ApprovedWords;
  glossary: readonly GlossaryEntry[];
}

/**
 * Whether a word must not be reported as unknown: it is in the translator's own list, it is in a
 * sentence approved elsewhere in the project (the translator already decided), or it is a word of
 * a glossary pair. Names and words copied from the source are handled by the check itself.
 */
export function isExempt(word: string, inputs: ExemptionInputs): boolean {
  if (inputs.used?.has(usedWordKey(word, inputs.language))) return true;
  const key = fold(word, inputs.language);
  if (inputs.approved?.get(key)?.some((id) => id !== inputs.segmentId)) return true;
  return inputs.glossary.some((e) => wordsOf(e.target).some((g) => fold(g, inputs.language) === key));
}
