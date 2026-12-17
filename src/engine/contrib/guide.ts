/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The guided conversation that works with no model at all. For each kind of contribution the
 * workshop asks one question at a time, almost always with choices to tap; `nextStep` says which
 * question comes next from the answers so far, and `buildContribution` turns the finished answers
 * into a contribution (validated by the schema like everything else). Pure: the screen renders
 * the steps, loads the chosen lesson and keeps the recordings; questions are message keys.
 */
import type { Card, Lesson } from "@/content/schema/lesson.schema";
import { LEVELS, levelFromKey, type Level } from "@/content/schema/levels";
import { GAME_ART } from "@/engine/blocks/game";
import { lessonHash, orderHash, refFor, textAt } from "@/engine/contrib/apply";
import { GAME_IDEAS, cardFromConcept, gameFromChoices, type GameIdea } from "@/engine/contrib/build";
import { parseContribution, type ContributionAuthor, type ContributionKind, type LessonOp, type ParseResult, type PicturePart, type TextPart } from "@/engine/contrib/schema";
import { helperRefs, refPath, translationOf, type HelperRef } from "@/engine/translation";
import type { Translate } from "@/i18n/messages";
import { categoriesFor, findWord, lexicon } from "@/lib/lexicon/lexicon";

/** The kinds a teacher can start from the menu (a new lesson has its own builder). */
export const GUIDED_KINDS = ["lesson-edit", "translation", "lexicon", "recording", "curriculum", "game", "wish"] as const satisfies readonly ContributionKind[];
export type GuidedKind = (typeof GUIDED_KINDS)[number];

export interface Choice {
  id: string;
  /** Text to show as it is (a lesson title, a word); taught text carries `lang`. */
  label?: string;
  /** A message key to show instead. */
  labelKey?: string;
  vars?: Record<string, string | number>;
  picture?: string;
  lang?: string;
}

export interface Step {
  id: string;
  questionKey: string;
  vars?: Record<string, string | number>;
  choices: Choice[];
  /** A text box under the choices; `optional` adds a "skip" choice. */
  text?: { optional: boolean; lang?: string; initial?: string; multiline?: boolean };
  /** A screen of its own: the word-by-word recorder, or the lesson order. */
  special?: "record" | "order";
  /** Waiting for the screen to load the chosen lesson (or order). */
  wait?: boolean;
  /** Nothing can be made from here; the screen offers to start again. */
  dead?: boolean;
}

export interface Answer {
  step: string;
  choice?: string;
  text?: string;
}

export interface GuideContext {
  /** The interface language. */
  locale: string;
  /** Languages that can be taught (code + own name). */
  languages: { code: string; name: string }[];
  /** Lessons of a language (all of them, or one level's) as this device sees them (shipped plus the teacher's own). */
  lessonsFor: (language: string, level?: Level) => { id: string; title: string }[];
  /** The chosen lesson, once the screen has loaded it (with this device's changes applied). */
  lesson?: Lesson;
  /** The current lesson order of the chosen level. */
  order?: string[];
}

export const SKIP = "__skip";

export const get = (answers: readonly Answer[], step: string) => answers.find((a) => a.step === step);
const choiceOf = (answers: readonly Answer[], step: string) => get(answers, step)?.choice;
const textOf = (answers: readonly Answer[], step: string) => get(answers, step)?.text?.trim();

const ask = (id: string, questionKey: string, choices: Choice[], extra: Partial<Step> = {}): Step => ({ id, questionKey, choices, ...extra });

function cardLabel(card: Card): string {
  const text = card.prompt.text ?? card.storyPages?.[0]?.text ?? card.options?.find((o) => o.text)?.text ?? card.match?.text ?? "";
  return text.length > 40 ? `${text.slice(0, 39)}…` : text;
}
function cardPicture(card: Card): string | undefined {
  return card.prompt.emoji ?? card.match?.emoji ?? card.options?.find((o) => o.id === card.correctOptionId)?.emoji ?? card.storyPages?.[0]?.emoji ?? card.options?.[0]?.emoji;
}
const cardChoices = (lesson: Lesson, exclude?: string): Choice[] =>
  lesson.items
    .filter((c) => c.id !== exclude)
    .map((c, i) => ({ id: c.id, labelKey: "contrib.guide.cardN", vars: { n: i + 1, word: cardLabel(c) || "—" }, picture: cardPicture(c) }));

function pickLesson(kind: GuidedKind, answers: readonly Answer[], ctx: GuideContext): Step | null {
  if (!choiceOf(answers, "language")) return ask("language", "contrib.guide.language", ctx.languages.map((l) => ({ id: l.code, label: l.name, lang: l.code })));
  // Only the order of lessons is made for one level; every other change finds its lesson by language.
  if (kind === "curriculum") return choiceOf(answers, "level") ? null : ask("level", "contrib.guide.level", LEVELS.map((n) => ({ id: String(n), labelKey: `level.${n}` })));
  if (!choiceOf(answers, "lesson")) {
    const lessons = ctx.lessonsFor(choiceOf(answers, "language")!);
    if (lessons.length === 0) return ask("lesson", "contrib.guide.noLessons", [], { dead: true });
    return ask("lesson", "contrib.guide.lesson", lessons.map((l) => ({ id: l.id, label: l.title, lang: choiceOf(answers, "language") })));
  }
  if (!ctx.lesson || ctx.lesson.id !== choiceOf(answers, "lesson")) return ask("lesson-wait", "contrib.guide.loading", [], { wait: true });
  return null;
}

function textParts(card: Card): { at: TextPart; key: string; vars?: Record<string, string | number> }[] {
  const out: { at: TextPart; key: string; vars?: Record<string, string | number> }[] = [];
  if (card.prompt.text !== undefined || !card.storyPages) out.push({ at: { part: "prompt" }, key: "contrib.guide.part.prompt" });
  if (card.match?.text) out.push({ at: { part: "match" }, key: "contrib.guide.part.match" });
  card.options?.forEach((o, i) => o.text && out.push({ at: { part: "option", optionId: o.id }, key: "contrib.guide.part.option", vars: { n: i + 1 } }));
  card.storyPages?.forEach((_, i) => out.push({ at: { part: "page", page: i }, key: "contrib.guide.part.page", vars: { n: i + 1 } }));
  if (card.hint) out.push({ at: { part: "hint" }, key: "contrib.guide.part.hint" });
  if (card.explanation) out.push({ at: { part: "explanation" }, key: "contrib.guide.part.explanation" });
  return out;
}
const partId = (at: TextPart | PicturePart) => (at.part === "option" ? `option:${at.optionId}` : at.part === "page" ? `page:${at.page}` : at.part);

function pictureParts(card: Card): { at: PicturePart; key: string; vars?: Record<string, string | number>; picture?: string }[] {
  const out: { at: PicturePart; key: string; vars?: Record<string, string | number>; picture?: string }[] = [];
  if (!card.storyPages && (card.prompt.emoji || !card.options)) out.push({ at: { part: "prompt" }, key: "contrib.guide.part.prompt", picture: card.prompt.emoji });
  if (card.match) out.push({ at: { part: "match" }, key: "contrib.guide.part.match", picture: card.match.emoji });
  card.options?.forEach((o, i) => out.push({ at: { part: "option", optionId: o.id }, key: "contrib.guide.part.option", vars: { n: i + 1 }, picture: o.emoji }));
  card.storyPages?.forEach((p, i) => out.push({ at: { part: "page", page: i }, key: "contrib.guide.part.page", vars: { n: i + 1 }, picture: p.emoji }));
  return out;
}

function categoryChoices(language: string, locale: string): Choice[] {
  return categoriesFor(language).map((c) => ({ id: c.id, label: c.labels[locale] ?? c.label ?? c.concepts.slice(0, 2).map((x) => x.words[language]).join(", "), lang: c.labels[locale] ? locale : language, picture: c.emoji }));
}
const conceptLabel = (id: string, locale: string, language: string) => {
  const c = lexicon.concepts.find((x) => x.id === id);
  return c ? { label: c.words[locale] ?? c.words[language] ?? c.id, lang: c.words[locale] ? locale : language } : { label: id, lang: language };
};

function positionChoices(lesson: Lesson, exclude?: string): Choice[] {
  return [
    { id: "first", labelKey: "contrib.guide.atStart" },
    ...lesson.items.filter((c) => c.id !== exclude).map((c) => ({ id: c.id, labelKey: "contrib.guide.afterCard", vars: { n: lesson.items.indexOf(c) + 1, word: cardLabel(c) || "—" }, picture: cardPicture(c) })),
  ];
}

function editStep(answers: readonly Answer[], ctx: GuideContext): Step | null {
  const lesson = ctx.lesson!;
  const change = choiceOf(answers, "change");
  if (!change) {
    const choices: Choice[] = [
      { id: "fix", labelKey: "contrib.guide.change.fix" },
      { id: "add", labelKey: "contrib.guide.change.add" },
      ...(lesson.items.length > 3 ? [{ id: "remove", labelKey: "contrib.guide.change.remove" }] : []),
      { id: "move", labelKey: "contrib.guide.change.move" },
      { id: "picture", labelKey: "contrib.guide.change.picture" },
    ];
    return ask("change", "contrib.guide.change", choices);
  }
  if (change === "add") {
    const category = choiceOf(answers, "category");
    if (!category) return ask("category", "contrib.guide.category", categoryChoices(lesson.language, ctx.locale));
    const concept = choiceOf(answers, "concept");
    if (!concept) {
      const used = new Set(lesson.items.map((c) => c.prompt.text));
      const concepts = lexicon.concepts.filter((c) => c.category === category && c.words[lesson.language] && !used.has(c.words[lesson.language]));
      if (concepts.length === 0) return ask("concept", "contrib.guide.noConcepts", [], { dead: true });
      return ask("concept", "contrib.guide.concept", concepts.map((c) => ({ id: c.id, label: c.words[lesson.language], lang: lesson.language, picture: c.emoji })));
    }
    if (lesson.type === "sort" && !choiceOf(answers, "group")) return ask("group", "contrib.guide.group", (lesson.groups ?? []).map((g) => ({ id: g.id, label: g.label, lang: lesson.language, picture: g.emoji })));
    if (!choiceOf(answers, "position")) return ask("position", "contrib.guide.position", positionChoices(lesson));
    return null;
  }
  const cardId = choiceOf(answers, "card");
  if (!cardId) return ask("card", change === "remove" ? "contrib.guide.cardRemove" : "contrib.guide.card", cardChoices(lesson));
  const card = lesson.items.find((c) => c.id === cardId);
  if (!card) return ask("card", "contrib.guide.card", cardChoices(lesson));
  if (change === "remove") return null;
  if (change === "move") return choiceOf(answers, "position") ? null : ask("position", "contrib.guide.moveTo", positionChoices(lesson, cardId));
  if (change === "fix") {
    const parts = textParts(card);
    const part = choiceOf(answers, "part") ?? (parts.length === 1 ? partId(parts[0].at) : undefined);
    if (!part) return ask("part", "contrib.guide.part", parts.map((p) => ({ id: partId(p.at), labelKey: p.key, vars: p.vars })));
    if (get(answers, "text")?.text === undefined) {
      const at = parts.find((p) => partId(p.at) === part)?.at ?? { part: "prompt" as const };
      const current = textAt(card, at);
      const picture = cardPicture(card);
      const concept = picture ? lexicon.concepts.find((c) => c.emoji === picture) : current ? findWord(current, lesson.language) : undefined;
      const word = concept?.words[lesson.language];
      const helper = at.part === "hint" || at.part === "explanation";
      return ask("text", "contrib.guide.newText", word && word !== current && !helper ? [{ id: `word:${word}`, label: word, lang: lesson.language, picture: concept?.emoji }] : [], {
        vars: { before: current || "—" },
        text: { optional: false, lang: lesson.language, initial: current },
      });
    }
    return null;
  }
  // picture
  const parts = pictureParts(card);
  const part = choiceOf(answers, "ppart") ?? (parts.length === 1 ? partId(parts[0].at) : undefined);
  if (!part) return ask("ppart", "contrib.guide.picturePart", parts.map((p) => ({ id: partId(p.at), labelKey: p.key, vars: p.vars, picture: p.picture })));
  const category = choiceOf(answers, "category");
  if (!category) return ask("category", "contrib.guide.pictureCategory", categoryChoices(lesson.language, ctx.locale));
  if (!choiceOf(answers, "concept")) {
    return ask(
      "concept",
      "contrib.guide.pictureName",
      lexicon.concepts.filter((c) => c.category === category).map((c) => ({ id: c.id, ...conceptLabel(c.id, ctx.locale, lesson.language), picture: c.emoji })),
    );
  }
  return null;
}

/** The helper texts a translation walks through: missing ones first, at most twelve. */
export function translationSlots(lesson: Lesson, locale: string): HelperRef[] {
  const refs: HelperRef[] = [...helperRefs(lesson)];
  for (const card of lesson.items) if (card.prompt.text) refs.push({ field: "prompt", cardId: card.id });
  return refs.filter((r) => !translationOf(lesson.translations?.[locale], r)).slice(0, 12);
}

function originalText(lesson: Lesson, ref: HelperRef): string {
  const card = "cardId" in ref ? lesson.items.find((c) => c.id === ref.cardId) : undefined;
  switch (ref.field) {
    case "title":
      return lesson.title;
    case "description":
      return lesson.description;
    case "hint":
      return card?.hint ?? "";
    case "explanation":
      return card?.explanation ?? "";
    case "prompt":
      return card?.prompt.text ?? "";
    default:
      return "";
  }
}

function translationStep(answers: readonly Answer[], ctx: GuideContext): Step | null {
  const lesson = ctx.lesson!;
  if (lesson.language === ctx.locale) return ask("same", "contrib.guide.translationSame", [], { dead: true });
  const slots = translationSlots(lesson, ctx.locale);
  if (slots.length === 0) return ask("none", "contrib.guide.translationDone", [], { dead: true });
  for (const ref of slots) {
    const id = `t:${refPath(ref)}`;
    if (get(answers, id)) continue;
    const original = originalText(lesson, ref);
    const concept = ref.field === "prompt" ? findWord(original, lesson.language) : undefined;
    const meaning = concept?.words[ctx.locale];
    return ask(id, ref.field === "prompt" ? "contrib.guide.translateMeaning" : "contrib.guide.translate", meaning ? [{ id: `word:${meaning}`, label: meaning, lang: ctx.locale, picture: concept?.emoji }] : [], {
      vars: { original: original.length > 120 ? `${original.slice(0, 119)}…` : original, field: ref.field },
      text: { optional: true, lang: ctx.locale, multiline: ref.field !== "prompt" && ref.field !== "title" },
    });
  }
  return null;
}

const REASONS = ["children", "region", "wrong", "other"] as const;

function lexiconStep(answers: readonly Answer[], ctx: GuideContext): Step | null {
  const action = choiceOf(answers, "action");
  if (!action) return ask("action", "contrib.guide.lexiconAction", ["add-word", "correct-word", "new-concept"].map((a) => ({ id: a, labelKey: `contrib.guide.lexicon.${a}` })));
  const language = choiceOf(answers, "language");
  if (!language) return ask("language", "contrib.guide.lexiconLanguage", ctx.languages.map((l) => ({ id: l.code, label: l.name, lang: l.code })));
  const category = choiceOf(answers, "category");
  if (!category) {
    const all = lexicon.categories.map((c) => ({ id: c.id, label: c.labels[ctx.locale] ?? c.labels[language] ?? c.id, lang: c.labels[ctx.locale] ? ctx.locale : language, picture: c.emoji }));
    return ask("category", "contrib.guide.category", all);
  }
  if (action !== "new-concept") {
    if (!choiceOf(answers, "concept")) {
      const concepts = lexicon.concepts.filter((c) => c.category === category && (action === "add-word" ? !c.words[language] : !!c.words[language]));
      if (concepts.length === 0) return ask("concept", action === "add-word" ? "contrib.guide.nothingMissing" : "contrib.guide.noConcepts", [], { dead: true });
      return ask(
        "concept",
        action === "add-word" ? "contrib.guide.missingConcept" : "contrib.guide.correctConcept",
        concepts.map((c) => (action === "add-word" ? { id: c.id, ...conceptLabel(c.id, ctx.locale, language), picture: c.emoji } : { id: c.id, label: c.words[language], lang: language, picture: c.emoji })),
      );
    }
  } else if (!choiceOf(answers, "picture")) {
    return ask("picture", "contrib.guide.newPicture", [{ id: SKIP, labelKey: "contrib.guide.noPicture" }, ...GAME_ART.map((a) => ({ id: a, picture: a, labelKey: "contrib.guide.pictureChoice" }))]);
  }
  if (!textOf(answers, "word")) {
    const concept = lexicon.concepts.find((c) => c.id === choiceOf(answers, "concept"));
    return ask("word", "contrib.guide.word", [], { vars: { language: ctx.languages.find((l) => l.code === language)?.name ?? language }, text: { optional: false, lang: language, initial: action === "correct-word" ? concept?.words[language] : undefined } });
  }
  if (action === "new-concept" && language !== ctx.locale && !get(answers, "meaning")) return ask("meaning", "contrib.guide.meaning", [], { text: { optional: true, lang: ctx.locale } });
  if (!get(answers, "reason")) return ask("reason", "contrib.guide.reason", REASONS.map((r) => ({ id: r, labelKey: `contrib.guide.reason.${r}` })), { text: { optional: false, lang: ctx.locale } });
  return null;
}

const WISH_WHAT = ["bigger", "sound", "game", "reading"] as const;
const WISH_WHY = ["children", "phone", "language", "time"] as const;
const WISH_CHECK = ["children", "alone", "phone", "teachers"] as const;

function wishStep(answers: readonly Answer[], ctx: GuideContext): Step | null {
  const lang = ctx.locale;
  if (!get(answers, "what")) return ask("what", "contrib.guide.wishWhat", WISH_WHAT.map((w) => ({ id: w, labelKey: `contrib.guide.wish.what.${w}` })), { text: { optional: false, lang, multiline: true } });
  if (!choiceOf(answers, "forWhom")) return ask("forWhom", "contrib.guide.wishFor", ["level-1", "level-2", "level-3", "teachers", "families", "everyone"].map((w) => ({ id: w, labelKey: `contrib.wish.for.${w}` })));
  if (!get(answers, "why")) return ask("why", "contrib.guide.wishWhy", WISH_WHY.map((w) => ({ id: w, labelKey: `contrib.guide.wish.why.${w}` })), { text: { optional: true, lang } });
  if (!get(answers, "check")) return ask("check", "contrib.guide.wishCheck", WISH_CHECK.map((w) => ({ id: w, labelKey: `contrib.guide.wish.check.${w}` })), { text: { optional: false, lang } });
  return null;
}

function gameStep(answers: readonly Answer[]): Step | null {
  const idea = choiceOf(answers, "idea");
  if (!idea) return ask("idea", "contrib.guide.gameIdea", GAME_IDEAS.map((i) => ({ id: i, labelKey: `contrib.guide.game.${i}` })));
  const player = choiceOf(answers, "player");
  if (!player) return ask("player", "contrib.guide.gamePlayer", GAME_ART.map((a) => ({ id: a, picture: a, labelKey: "contrib.guide.pictureChoice" })));
  if (!choiceOf(answers, "thing")) return ask("thing", idea === "reach" ? "contrib.guide.gameWall" : "contrib.guide.gameThing", GAME_ART.filter((a) => a !== player).map((a) => ({ id: a, picture: a, labelKey: "contrib.guide.pictureChoice" })));
  if (!choiceOf(answers, "count")) return ask("count", "contrib.guide.gameCount", ["3", "5", "8"].map((n) => ({ id: n, label: n })));
  if (!get(answers, "title")) return ask("title", "contrib.guide.gameTitle", [{ id: `title:${idea}`, labelKey: `contrib.game.title.${idea}` }], { text: { optional: false } });
  return null;
}

/** The next question, or null when the answers are complete. */
export function nextStep(kind: GuidedKind, answers: readonly Answer[], ctx: GuideContext): Step | null {
  switch (kind) {
    case "wish":
      return wishStep(answers, ctx);
    case "game":
      return gameStep(answers);
    case "lexicon":
      return lexiconStep(answers, ctx);
    case "curriculum": {
      const pick = pickLesson(kind, answers, ctx);
      if (pick) return pick;
      if (!ctx.order) return ask("order-wait", "contrib.guide.loading", [], { wait: true });
      if (ctx.order.length < 2) return ask("order", "contrib.guide.orderTooFew", [], { dead: true });
      return get(answers, "order") ? null : ask("order", "contrib.guide.order", [], { special: "order" });
    }
    case "recording": {
      const pick = pickLesson(kind, answers, ctx);
      if (pick) return pick;
      return get(answers, "record") ? null : ask("record", "contrib.guide.record", [], { special: "record" });
    }
    case "translation": {
      const pick = pickLesson(kind, answers, ctx);
      return pick ?? translationStep(answers, ctx);
    }
    case "lesson-edit": {
      const pick = pickLesson(kind, answers, ctx);
      return pick ?? editStep(answers, ctx);
    }
  }
}

export interface BuildInput {
  id: string;
  createdAt: string;
  author: ContributionAuthor;
  /** Message lookup in the interface language (chips that stand for the teacher's words). */
  t: Translate;
  /** Recordings made in the recorder step, by slot. */
  takes?: { slot: string; audioData: string }[];
}

function answerText(answers: readonly Answer[], step: string, t: Translate, prefix: string): string {
  const a = get(answers, step);
  if (!a) return "";
  if (a.text?.trim()) return a.text.trim();
  if (a.choice?.startsWith("word:")) return a.choice.slice(5);
  if (a.choice && a.choice !== SKIP) return t(`${prefix}.${a.choice}`);
  return "";
}

function parsePart(id: string): TextPart {
  if (id.startsWith("option:")) return { part: "option", optionId: id.slice(7) };
  if (id.startsWith("page:")) return { part: "page", page: Number(id.slice(5)) };
  return { part: id as "prompt" };
}

/** Turns finished answers into a contribution; every result passes parseContribution. */
export function buildContribution(kind: GuidedKind, answers: readonly Answer[], ctx: GuideContext, input: BuildInput): ParseResult {
  const meta = { v: 1 as const, id: input.id, createdAt: input.createdAt, author: input.author, needsReview: false, madeWith: "hand" as const };
  const lesson = ctx.lesson;
  switch (kind) {
    case "wish": {
      const what = answerText(answers, "what", input.t, "contrib.guide.wish.what");
      const why = answerText(answers, "why", input.t, "contrib.guide.wish.why");
      const check = answerText(answers, "check", input.t, "contrib.guide.wish.check");
      const chip = choiceOf(answers, "what");
      const area = chip === "bigger" ? "phone" : chip === "sound" ? "sound" : chip === "game" ? "playing" : chip === "reading" ? "lessons" : "other";
      return parseContribution({ ...meta, kind, wish: { what, forWhom: choiceOf(answers, "forWhom"), why, howToKnow: check, area, locale: ctx.locale } });
    }
    case "game": {
      const idea = choiceOf(answers, "idea") as GameIdea;
      const chipTitle = textOf(answers, "title") || input.t(`contrib.game.title.${idea}`);
      const game = gameFromChoices({
        idea,
        player: choiceOf(answers, "player")!,
        thing: choiceOf(answers, "thing")!,
        count: Number(choiceOf(answers, "count")),
        title: chipTitle,
        texts: { got: input.t("contrib.game.say.got"), won: input.t("contrib.game.say.won"), lost: input.t("contrib.game.say.lost") },
        id: `my-${input.id.slice(2, 12)}`,
      });
      return parseContribution({ ...meta, kind, game });
    }
    case "lexicon": {
      const action = choiceOf(answers, "action");
      const language = choiceOf(answers, "language")!;
      const word = textOf(answers, "word") ?? "";
      const reason = answerText(answers, "reason", input.t, "contrib.guide.reason");
      if (action === "new-concept") {
        const meaning = textOf(answers, "meaning");
        const picture = choiceOf(answers, "picture");
        const slug = word
          .normalize("NFKD")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 30);
        return parseContribution({
          ...meta,
          kind,
          proposal: {
            action,
            conceptId: `new-${slug || input.id.slice(2, 10)}`,
            category: choiceOf(answers, "category"),
            ...(picture && picture !== SKIP ? { emoji: picture } : {}),
            words: { [language]: word, ...(meaning && ctx.locale !== language ? { [ctx.locale]: meaning } : {}) },
            language,
            reason,
          },
        });
      }
      const conceptId = choiceOf(answers, "concept")!;
      const before = lexicon.concepts.find((c) => c.id === conceptId)?.words[language];
      return parseContribution({ ...meta, kind, proposal: action === "correct-word" ? { action, conceptId, language, word, before: before ?? "", reason } : { action, conceptId, language, word, reason } });
    }
    case "curriculum": {
      const ids = JSON.parse(get(answers, "order")?.text ?? "[]") as unknown;
      return parseContribution({ ...meta, kind, language: choiceOf(answers, "language"), level: levelFromKey(choiceOf(answers, "level") ?? ""), lessonIds: ids, base: orderHash(ctx.order ?? []) });
    }
    case "recording":
      if (!lesson) return { ok: false, errors: ["target: no lesson"] };
      return parseContribution({ ...meta, kind, target: refFor(lesson), takes: input.takes ?? [] });
    case "translation": {
      if (!lesson) return { ok: false, errors: ["target: no lesson"] };
      const texts = translationSlots(lesson, ctx.locale)
        .map((ref) => ({ path: refPath(ref), text: answerText(answers, `t:${refPath(ref)}`, input.t, "contrib.none") }))
        .filter((x) => x.text);
      if (texts.length === 0) return { ok: false, errors: ["texts: nothing was written"] };
      return parseContribution({ ...meta, kind, target: refFor(lesson), locale: ctx.locale, texts });
    }
    case "lesson-edit": {
      if (!lesson) return { ok: false, errors: ["target: no lesson"] };
      const change = choiceOf(answers, "change");
      const cardId = choiceOf(answers, "card") ?? "";
      const position = choiceOf(answers, "position");
      const after = position === "first" ? null : (position ?? null);
      let op: LessonOp | null = null;
      if (change === "add") {
        const card = cardFromConcept(lesson, choiceOf(answers, "concept") ?? "", choiceOf(answers, "group"));
        if (card) op = { op: "add-card", after, card };
      } else if (change === "remove") op = { op: "remove-card", cardId };
      else if (change === "move") op = { op: "move-card", cardId, after };
      else if (change === "fix") {
        const card = lesson.items.find((c) => c.id === cardId);
        const parts = card ? textParts(card) : [];
        const at = parsePart(choiceOf(answers, "part") ?? (parts.length === 1 ? partId(parts[0].at) : "prompt"));
        const text = answerText(answers, "text", input.t, "contrib.none");
        if (card) op = { op: "set-text", cardId, at, text, before: textAt(card, at) };
      } else if (change === "picture") {
        const card = lesson.items.find((c) => c.id === cardId);
        const parts = card ? pictureParts(card) : [];
        const at = parsePart(choiceOf(answers, "ppart") ?? (parts.length === 1 ? partId(parts[0].at) : "prompt")) as PicturePart;
        const emoji = lexicon.concepts.find((c) => c.id === choiceOf(answers, "concept"))?.emoji;
        if (emoji) op = { op: "set-picture", cardId, at, emoji };
      }
      if (!op) return { ok: false, errors: ["ops: nothing to change"] };
      return parseContribution({ ...meta, kind, target: { ...refFor(lesson), hash: lessonHash(lesson) }, ops: [op] });
    }
  }
}
