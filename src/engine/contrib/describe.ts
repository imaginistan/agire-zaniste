/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * A contribution in plain words, in the interface language: what the teacher sees before anything
 * is kept, what a receiving teacher reviews, and what a pull request summarises. Every sentence
 * comes from messages/*.json (keys under contrib.describe.*); the teacher's own words are inserted
 * as variables and never interpreted.
 */
import type { Card, Lesson } from "@/content/schema/lesson.schema";
import { getLanguage } from "@/content/registry";
import type { Contribution, LessonOp } from "@/engine/contrib/schema";
import { bookContributionTranslated } from "@/i18n/advertised";
import { isUiLocale, type UiLocale } from "@/i18n/config";
import { translatorFor, type Translate } from "@/i18n/messages";
import { lexicon } from "@/lib/lexicon/lexicon";

export interface Description {
  /** One short sentence: "Adds 1 card to 'Reng', after card 3". */
  headline: string;
  /** Further plain sentences, one per change or per detail. */
  lines: string[];
}

const short = (text: string, max = 60) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function cardLabel(card: Card | undefined): string {
  if (!card) return "—";
  return short(card.prompt.text ?? card.storyPages?.[0]?.text ?? card.options?.find((o) => o.text)?.text ?? card.match?.text ?? card.id);
}

function languageName(code: string): string {
  return getLanguage(code)?.name ?? code;
}

function conceptName(id: string, locale: string, language: string): string {
  const concept = lexicon.concepts.find((c) => c.id === id);
  return concept?.words[locale] ?? concept?.words[language] ?? id;
}

/** The name of a picture: the lexicon word for it in the interface language, else in the lesson's. */
export function pictureName(emoji: string, locale: string, language: string): string | undefined {
  const concept = lexicon.concepts.find((c) => c.emoji === emoji);
  return concept ? (concept.words[locale] ?? concept.words[language]) : undefined;
}

function describeOp(op: LessonOp, t: Translate, lesson: string, base: Lesson | undefined, locale: string, language: string): string {
  const number = (id: string | null) => (id === null ? 0 : (base?.items.findIndex((c) => c.id === id) ?? -1) + 1 || id);
  const card = (id: string) => base?.items.find((c) => c.id === id);
  switch (op.op) {
    case "set-text":
      return t("contrib.describe.setText", { before: short(op.before) || "—", text: short(op.text) || "—", n: number(op.cardId), lesson });
    case "add-card": {
      const word = short(op.card.prompt.text ?? op.card.storyPages?.[0]?.text ?? (op.card.prompt.emoji ? (pictureName(op.card.prompt.emoji, locale, language) ?? "") : "") ?? "");
      return op.after === null ? t("contrib.describe.addCardFirst", { word: word || "—", lesson }) : t("contrib.describe.addCard", { word: word || "—", lesson, n: number(op.after) });
    }
    case "remove-card":
      return t("contrib.describe.removeCard", { n: number(op.cardId), word: cardLabel(card(op.cardId)), lesson });
    case "move-card":
      return op.after === null
        ? t("contrib.describe.moveCardFirst", { n: number(op.cardId), word: cardLabel(card(op.cardId)), lesson })
        : t("contrib.describe.moveCard", { n: number(op.cardId), word: cardLabel(card(op.cardId)), lesson, m: number(op.after) });
    case "set-picture":
      return t("contrib.describe.setPicture", { n: number(op.cardId), lesson, name: pictureName(op.emoji, locale, language) ?? t("contrib.describe.aPicture") });
  }
}

/**
 * Describes a contribution. `base` is the lesson it changes, when the caller has it: card numbers
 * and card words then come from it; without it the summary names cards by their ids.
 */
export function describe(c: Contribution, locale: UiLocale | string, base?: Lesson): Description {
  const ui: UiLocale = isUiLocale(locale) ? locale : "en";
  const t = translatorFor(ui);
  const lines: string[] = [];
  let headline: string;
  switch (c.kind) {
    case "lesson-new":
      headline = t("contrib.describe.lessonNew", { title: short(c.lesson.title), count: c.lesson.items.length, level: t(`level.${c.lesson.level}`), language: languageName(c.lesson.language) });
      break;
    case "lesson-edit": {
      const lesson = short(base?.title ?? c.target.title);
      const sentences = c.ops.map((op) => describeOp(op, t, lesson, base, ui, c.target.language));
      headline = sentences[0];
      lines.push(...sentences.slice(1));
      break;
    }
    case "translation":
      headline = t("contrib.describe.translation", { count: c.texts.length, language: languageName(c.locale), lesson: short(base?.title ?? c.target.title) });
      lines.push(...c.texts.slice(0, 6).map((x) => t("contrib.describe.translationLine", { text: short(x.text, 80) })));
      break;
    case "recording":
      headline = t("contrib.describe.recording", { count: c.takes.length, lesson: short(base?.title ?? c.target.title) });
      lines.push(t("contrib.describe.recordingStays"));
      break;
    case "curriculum":
      headline = t("contrib.describe.curriculum", { count: c.lessonIds.length, language: languageName(c.language), level: t(`level.${c.level}`) });
      break;
    case "game":
      headline = t("contrib.describe.game", { title: short(c.game.title) || "—", things: c.game.things.length, rules: c.game.rules.length });
      break;
    case "lexicon": {
      const p = c.proposal;
      const language = languageName(p.language);
      if (p.action === "add-word") headline = t("contrib.describe.lexiconAdd", { word: p.word, language, concept: conceptName(p.conceptId, ui, p.language) });
      else if (p.action === "correct-word") headline = t("contrib.describe.lexiconCorrect", { word: p.word, before: p.before, language, concept: conceptName(p.conceptId, ui, p.language) });
      else headline = t("contrib.describe.lexiconNew", { word: p.words[p.language] ?? "—", language });
      lines.push(t("contrib.describe.reason", { reason: short(p.reason, 200) }), t("contrib.describe.lexiconProposal"));
      break;
    }
    case "book-new":
      // Only the workbench makes this kind, but a person may meet it in any interface language (a
      // received package, a log kept earlier). Where its words are not translated, the headline is
      // the book's own title and nothing English is written around it.
      if (!bookContributionTranslated(ui)) {
        headline = short(c.book.title);
        break;
      }
      headline = t("contrib.describe.bookNew", { title: short(c.book.title), pages: c.book.pages.length, language: languageName(c.book.language) });
      if (c.book.contributor.role) lines.push(t("contrib.describe.bookFrom", { from: short(c.book.contributor.role, 120) }));
      break;
    case "wish":
      headline = t("contrib.describe.wish", { what: short(c.wish.what, 120) });
      lines.push(t("contrib.describe.wishFor", { who: t(`contrib.wish.for.${c.wish.forWhom}`) }));
      if (c.wish.why.trim()) lines.push(t("contrib.describe.wishWhy", { why: short(c.wish.why, 200) }));
      lines.push(t("contrib.describe.wishCheck", { check: short(c.wish.howToKnow, 200) }), t("contrib.describe.wishHonest"));
      break;
  }
  if (c.needsReview) lines.push(t("contrib.describe.needsReview"));
  lines.push(t("contrib.describe.by", { name: c.author.penName }));
  return { headline, lines };
}
