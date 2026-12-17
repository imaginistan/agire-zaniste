/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The project's glossary (term pairs the translator fixed) and how a term is found in running text.
 * Kurdish, Turkish and Persian add endings to names and nouns ("Amed" → "Amedê", "Ahmet" →
 * "Ahmet'in"), so a term matches a word that *starts with* it; a term of several words matches
 * when the words follow each other. Import and export are plain TSV (source, target, note), so a
 * glossary can be kept in any spreadsheet. Pure.
 */
import { CONTROL_CHARACTERS, fold, wordsOf } from "@/engine/translation/text";

export interface GlossaryEntry {
  source: string;
  target: string;
  note?: string;
}

/** Longest term and note kept (characters). */
export const MAX_TERM = 120;
export const MAX_NOTE = 300;
export const MAX_GLOSSARY = 2000;

/**
 * Whether `text` contains `term`: the term's words in a row, each matching the start of a word of
 * the text (an ending may follow). A single letter only matches a whole word.
 */
export function containsTerm(text: string, term: string, language: string): boolean {
  const termWords = wordsOf(term).map((w) => fold(w, language));
  if (termWords.length === 0) return false;
  const words = wordsOf(text).map((w) => fold(w, language));
  const matches = (word: string, t: string) => (t.length <= 2 ? word === t : word.startsWith(t) || word.replace(/['’]/g, "").startsWith(t.replace(/['’]/g, "")));
  for (let i = 0; i + termWords.length <= words.length; i++) {
    if (termWords.every((t, k) => matches(words[i + k], t))) return true;
  }
  return false;
}

/** The glossary entries whose source term is in this source sentence. */
export function termsIn(source: string, glossary: readonly GlossaryEntry[], language: string): GlossaryEntry[] {
  return glossary.filter((e) => containsTerm(source, e.source, language));
}

const clean = (s: string, max: number) => s.replace(CONTROL_CHARACTERS, "").replace(/\s+/g, " ").trim().slice(0, max);

/** Adds a pair, or replaces the pair with the same source term (folded). */
export function setTerm(glossary: readonly GlossaryEntry[], entry: GlossaryEntry, sourceLanguage: string): GlossaryEntry[] {
  const source = clean(entry.source, MAX_TERM);
  const target = clean(entry.target, MAX_TERM);
  if (!source || !target) return [...glossary];
  const note = entry.note ? clean(entry.note, MAX_NOTE) : "";
  const key = fold(source, sourceLanguage);
  const next: GlossaryEntry = { source, target, ...(note ? { note } : {}) };
  const at = glossary.findIndex((e) => fold(e.source, sourceLanguage) === key);
  if (at >= 0) return glossary.map((e, i) => (i === at ? next : e));
  return [...glossary, next].slice(0, MAX_GLOSSARY);
}

export function removeTerm(glossary: readonly GlossaryEntry[], source: string, sourceLanguage: string): GlossaryEntry[] {
  const key = fold(source, sourceLanguage);
  return glossary.filter((e) => fold(e.source, sourceLanguage) !== key);
}

/** Plain TSV: one pair per line, tab-separated; tabs and line breaks inside a term become spaces. */
export function glossaryToTsv(glossary: readonly GlossaryEntry[]): string {
  const cell = (s: string) => s.replace(/[\t\r\n]+/g, " ");
  return ["source\ttarget\tnote", ...glossary.map((e) => [cell(e.source), cell(e.target), cell(e.note ?? "")].join("\t"))].join("\n") + "\n";
}

/**
 * Reads TSV (with or without the header line). Lines without a source and a target are skipped
 * and counted; later lines replace earlier ones with the same source term.
 */
export function glossaryFromTsv(text: string, sourceLanguage: string, into: readonly GlossaryEntry[] = []): { glossary: GlossaryEntry[]; added: number; skipped: number } {
  let glossary = [...into];
  let added = 0;
  let skipped = 0;
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    const [source = "", target = "", note = ""] = line.split("\t");
    if (i === 0 && source.trim().toLowerCase() === "source" && target.trim().toLowerCase() === "target") return;
    if (!clean(source, MAX_TERM) || !clean(target, MAX_TERM)) {
      skipped++;
      return;
    }
    glossary = setTerm(glossary, { source, target, note }, sourceLanguage);
    added++;
  });
  return { glossary, added, skipped };
}
