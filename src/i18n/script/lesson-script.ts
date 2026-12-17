/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Renders a lesson in the learner's chosen script. Pure functions: the lesson
 * on disk never changes; the game receives a converted copy plus the writing
 * direction and numerals that go with the chosen script.
 */
import type { Language, Lesson } from "@/content/schema/lesson.schema";
import { mapTextSegments } from "@/engine/formula";
import { formatDigits, transliterate, type NumeralSystem } from "@/i18n/script/transliterate";

export type ScriptChoice = "primary" | "alt";

export interface ScriptView {
  /** ISO 15924 code of the script being shown. */
  script: "Latn" | "Arab" | "Cyrl" | "Other";
  dir: "ltr" | "rtl";
  numerals: NumeralSystem;
  /** BCP-47 tag with script subtag, e.g. "kmr-Arab". */
  lang: string;
}

export function scriptView(language: Language, choice: ScriptChoice): ScriptView {
  if (choice === "alt" && language.altScript) {
    const script = language.altScript.script;
    return { script, dir: script === "Arab" ? "rtl" : "ltr", numerals: language.altScript.numerals, lang: `${language.bcp47}-${script}` };
  }
  return { script: language.script, dir: language.dir, numerals: language.numerals ?? "latn", lang: language.bcp47 };
}

/** Converts one display string for the chosen script, honouring lesson overrides. */
export function convertText(text: string, language: Language, choice: ScriptChoice, overrides?: Lesson["scriptOverrides"]): string {
  // TeX between $ signs is neither transliterated nor given other digits; only the words around it are.
  return mapTextSegments(text, (part) => convertPlainText(part, language, choice, overrides));
}

function convertPlainText(text: string, language: Language, choice: ScriptChoice, overrides?: Lesson["scriptOverrides"]): string {
  const view = scriptView(language, choice);
  let out = text;
  if (choice === "alt" && language.altScript) {
    const override = overrides?.[language.altScript.script]?.[text];
    out = override ?? transliterate(text, language.altScript.transliterator);
  }
  return view.script === "Arab" ? arabicPunctuation(formatDigits(out, view.numerals)) : formatDigits(out, view.numerals);
}

/** In Arabic script, "?" "," ";" are written ؟ ، ؛ (only next to digits, spaces or line ends, to leave URLs alone). */
function arabicPunctuation(text: string): string {
  return text.replace(/\?/g, "؟").replace(/,(?=\s|$)/g, "،").replace(/;(?=\s|$)/g, "؛");
}

/** Returns a copy of the lesson with every learner-visible string in the chosen script. */
export function lessonInScript(lesson: Lesson, language: Language, choice: ScriptChoice): Lesson {
  const view = scriptView(language, choice);
  if (choice === "primary" && view.numerals === "latn" && view.script !== "Arab") return lesson;
  const c = (text: string | undefined) => (text === undefined ? undefined : convertText(text, language, choice, lesson.scriptOverrides));
  const media = <T extends { text?: string }>(m: T): T => ({ ...m, text: c(m.text) });
  return {
    ...lesson,
    title: c(lesson.title)!,
    description: c(lesson.description)!,
    groups: lesson.groups?.map((g) => ({ ...g, label: c(g.label)! })),
    items: lesson.items.map((card) => ({
      ...card,
      prompt: media(card.prompt),
      match: card.match ? media(card.match) : undefined,
      options: card.options?.map(media),
      storyPages: card.storyPages?.map((p) => ({ ...p, text: c(p.text)! })),
      hint: c(card.hint),
      explanation: c(card.explanation),
    })),
  };
}

/** Label for the toggle button: the first letters of each script. */
export function scriptLabel(script: ScriptView["script"]): string {
  return script === "Arab" ? "ئەبج" : script === "Cyrl" ? "Абв" : "Abc";
}
