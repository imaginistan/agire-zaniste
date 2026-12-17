/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Applying a contribution to the school's content: a new state is returned and the input is never
 * changed. Every changed lesson passes the lesson schema again, so a contribution can never leave
 * a lesson the player cannot play. The shared lexicon is never changed: a lexicon contribution is a
 * proposal and lands in the proposals list, marked as the teacher's own and not yet reviewed.
 */
import type { Book } from "@/content/schema/book.schema";
import { parseLesson, type Card, type Lesson } from "@/content/schema/lesson.schema";
import { getLanguage } from "@/content/registry";
import { GAME_ART, type Game } from "@/engine/blocks/game";
import { contentHash } from "@/engine/contrib/hash";
import { pictureAllowed } from "@/engine/contrib/pictures";
import { pictureKeySchema, type Contribution, type LessonOp, type LessonRef, type LexiconProposal, type NewCard, type PicturePart, type TextPart, type WishBody } from "@/engine/contrib/schema";
import { parseRefPath, withTranslation } from "@/engine/translation";
import { lexicon } from "@/lib/lexicon/lexicon";

/** What contributions change. Only the lessons a screen needs have to be loaded. */
export interface SchoolState {
  /** By lessonKey(language, id). */
  lessons: Readonly<Record<string, Lesson>>;
  /** Lesson order by curriculumKey(language, level). */
  curricula: Readonly<Record<string, readonly string[]>>;
  /** Lesson ids that exist, by curriculumKey (the shipped index, plus new lessons as they are applied). */
  known: Readonly<Record<string, readonly string[]>>;
  games: readonly Game[];
  lexicon: readonly { id: string; proposal: LexiconProposal }[];
  wishes: readonly { id: string; wish: WishBody }[];
  /** Library book ids that exist, by language (the shipped library, plus new books as they are applied). */
  knownBooks: Readonly<Record<string, readonly string[]>>;
  /** Library books made on the device. */
  books: readonly Book[];
}

export const emptyState = (): SchoolState => ({ lessons: {}, curricula: {}, known: {}, games: [], lexicon: [], wishes: [], knownBooks: {}, books: [] });

export const lessonKey = (language: string, id: string) => `${language}/${id}`;
export const curriculumKey = (language: string, level: number | string) => `${language}/${level}`;

export type ApplyResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };
const fail = <T>(...errors: string[]): ApplyResult<T> => ({ ok: false, errors });

/** The hash a lesson reference records: the lesson exactly as it was. */
export const lessonHash = (lesson: Lesson) => contentHash(lesson);
export const orderHash = (ids: readonly string[]) => contentHash(ids);

export function refFor(lesson: Lesson): LessonRef {
  return { language: lesson.language, lessonId: lesson.id, title: lesson.title.slice(0, 120), hash: lessonHash(lesson) };
}

function toCard(card: NewCard): Card {
  const media = <T extends { audioUrl?: null }>(m: T) => ({ ...m, audioUrl: null });
  return {
    ...card,
    prompt: media(card.prompt),
    match: card.match ? media(card.match) : undefined,
    options: card.options?.map(media),
    storyPages: card.storyPages?.map(media),
  } as Card;
}

function setText(card: Card, at: TextPart, text: string): Card | null {
  const value = text.trim() === "" ? undefined : text;
  switch (at.part) {
    case "prompt":
      return { ...card, prompt: { ...card.prompt, text: value } };
    case "match":
      return card.match ? { ...card, match: { ...card.match, text: value } } : null;
    case "option":
      if (!card.options?.some((o) => o.id === at.optionId)) return null;
      return { ...card, options: card.options.map((o) => (o.id === at.optionId ? { ...o, text: value } : o)) };
    case "page":
      if (!card.storyPages?.[at.page]) return null;
      return { ...card, storyPages: card.storyPages.map((p, i) => (i === at.page ? { ...p, text } : p)) };
    case "hint":
      return { ...card, hint: value };
    case "explanation":
      return { ...card, explanation: value };
  }
}

/** The text a part of a card shows now (for "before" in a summary and in a fix). */
export function textAt(card: Card, at: TextPart): string {
  switch (at.part) {
    case "prompt":
      return card.prompt.text ?? "";
    case "match":
      return card.match?.text ?? "";
    case "option":
      return card.options?.find((o) => o.id === at.optionId)?.text ?? "";
    case "page":
      return card.storyPages?.[at.page]?.text ?? "";
    case "hint":
      return card.hint ?? "";
    case "explanation":
      return card.explanation ?? "";
  }
}

function setPicture(card: Card, at: PicturePart, emoji: string): Card | null {
  const swap = <T extends { emoji?: string; imageUrl?: string }>(m: T): T => ({ ...m, emoji, imageUrl: undefined });
  switch (at.part) {
    case "prompt":
      return { ...card, prompt: swap(card.prompt) };
    case "match":
      return card.match ? { ...card, match: swap(card.match) } : null;
    case "option":
      if (!card.options?.some((o) => o.id === at.optionId)) return null;
      return { ...card, options: card.options.map((o) => (o.id === at.optionId ? swap(o) : o)) };
    case "page":
      if (!card.storyPages?.[at.page]) return null;
      return { ...card, storyPages: card.storyPages.map((p, i) => (i === at.page ? swap(p) : p)) };
  }
}

/** Removes a card's entries from every translation layer (they would point at nothing). */
function withoutCardTranslations(lesson: Lesson, cardId: string): Lesson["translations"] {
  if (!lesson.translations) return undefined;
  const out: NonNullable<Lesson["translations"]> = {};
  for (const [locale, layer] of Object.entries(lesson.translations)) {
    const items = { ...(layer.items ?? {}) };
    delete items[cardId];
    const next = { ...layer, items: Object.keys(items).length ? items : undefined };
    if (Object.values(next).some((v) => v !== undefined)) out[locale] = next;
  }
  return Object.keys(out).length ? out : undefined;
}

function insertAfter(items: Card[], card: Card, after: string | null): Card[] | null {
  if (after === null) return [card, ...items];
  const index = items.findIndex((c) => c.id === after);
  if (index < 0) return null;
  return [...items.slice(0, index + 1), card, ...items.slice(index + 1)];
}

function cardPictures(card: NewCard): string[] {
  return [card.prompt.emoji, card.match?.emoji, ...(card.options ?? []).map((o) => o.emoji), ...(card.storyPages ?? []).map((p) => p.emoji)].filter((e): e is string => !!e);
}

/** Applies lesson operations in order; the result is validated as a whole lesson. */
export function applyLessonOps(lesson: Lesson, ops: readonly LessonOp[]): ApplyResult<Lesson> {
  let items = [...lesson.items];
  let translations = lesson.translations;
  for (const [i, op] of ops.entries()) {
    const where = `ops.${i}`;
    if (op.op === "add-card") {
      if (items.some((c) => c.id === op.card.id)) return fail(`${where}: card "${op.card.id}" already exists`);
      const bad = cardPictures(op.card).find((e) => !pictureAllowed(e, lesson));
      if (bad) return fail(`${where}: unknown picture`);
      const next = insertAfter(items, toCard(op.card), op.after);
      if (!next) return fail(`${where}: no card "${op.after}" to add after`);
      items = next;
      continue;
    }
    const index = items.findIndex((c) => c.id === op.cardId);
    if (index < 0) return fail(`${where}: no card "${op.cardId}"`);
    const card = items[index];
    if (op.op === "set-text") {
      const next = setText(card, op.at, op.text);
      if (!next) return fail(`${where}: that card has no such text`);
      items = items.map((c, j) => (j === index ? next : c));
    } else if (op.op === "set-picture") {
      if (!pictureAllowed(op.emoji, lesson)) return fail(`${where}: unknown picture`);
      const next = setPicture(card, op.at, op.emoji);
      if (!next) return fail(`${where}: that card has no such picture`);
      items = items.map((c, j) => (j === index ? next : c));
    } else if (op.op === "remove-card") {
      items = items.filter((c) => c.id !== op.cardId);
      translations = withoutCardTranslations({ ...lesson, translations }, op.cardId);
    } else {
      if (op.after === op.cardId) return fail(`${where}: a card cannot follow itself`);
      const rest = items.filter((c) => c.id !== op.cardId);
      const next = insertAfter(rest, card, op.after);
      if (!next) return fail(`${where}: no card "${op.after}" to move after`);
      items = next;
    }
  }
  const parsed = parseLesson({ ...lesson, items, translations });
  return parsed.ok ? { ok: true, value: parsed.lesson } : fail(...parsed.errors);
}

/** Writes recordings into a lesson's cards, like the workshop recorder does (data URIs stay on the device). */
export function applyTakes(lesson: Lesson, takes: readonly { slot: string; audioData: string }[]): ApplyResult<Lesson> {
  let items = lesson.items;
  for (const take of takes) {
    const [cardId, kind, ref] = take.slot.split("/");
    const card = items.find((c) => c.id === cardId);
    if (!card) return fail(`takes: no card "${cardId}"`);
    const voice = <T extends { audioData?: string | null; audioUrl?: string | null }>(m: T): T => ({ ...m, audioData: take.audioData, audioUrl: null });
    let next: Card | null = null;
    if (kind === "prompt") next = { ...card, prompt: voice(card.prompt) };
    else if (kind === "option" && card.options?.some((o) => o.id === ref)) next = { ...card, options: card.options.map((o) => (o.id === ref ? voice(o) : o)) };
    else if (kind === "page" && card.storyPages?.[Number(ref)]) next = { ...card, storyPages: card.storyPages.map((p, i) => (i === Number(ref) ? voice(p) : p)) };
    if (!next) return fail(`takes: "${take.slot}" is not a place of that card`);
    const done = next;
    items = items.map((c) => (c.id === cardId ? done : c));
  }
  const parsed = parseLesson({ ...lesson, items });
  return parsed.ok ? { ok: true, value: parsed.lesson } : fail(...parsed.errors);
}

export function applyTranslation(lesson: Lesson, locale: string, texts: readonly { path: string; text: string }[]): ApplyResult<Lesson> {
  let next = lesson;
  for (const { path, text } of texts) {
    const ref = parseRefPath(path);
    if (!ref) return fail(`texts: "${path}" is not a helper text`);
    next = withTranslation(next, locale, ref, text);
  }
  const parsed = parseLesson(next);
  return parsed.ok ? { ok: true, value: parsed.lesson } : fail(...parsed.errors);
}

function checkLexicon(p: LexiconProposal): string[] {
  const concept = lexicon.concepts.find((c) => c.id === p.conceptId);
  if (!getLanguage(p.language)) return [`proposal.language: unknown language "${p.language}"`];
  switch (p.action) {
    case "add-word":
      if (!concept) return [`proposal.conceptId: unknown concept "${p.conceptId}"`];
      return concept.words[p.language] ? ["proposal: the lexicon already has a word here; propose a correction"] : [];
    case "correct-word":
      if (!concept) return [`proposal.conceptId: unknown concept "${p.conceptId}"`];
      return concept.words[p.language] ? [] : ["proposal: there is no word to correct; propose a missing word"];
    case "new-concept": {
      const errors: string[] = [];
      if (concept) errors.push(`proposal.conceptId: "${p.conceptId}" already exists`);
      if (!lexicon.categories.some((c) => c.id === p.category)) errors.push(`proposal.category: unknown category "${p.category}"`);
      if (p.emoji && !pictureAllowed(p.emoji)) errors.push("proposal.emoji: unknown picture");
      for (const code of Object.keys(p.words)) if (!getLanguage(code)) errors.push(`proposal.words.${code}: unknown language`);
      if (!p.words[p.language]) errors.push("proposal.words: the word in the proposal's own language is missing");
      return errors;
    }
  }
}

function lessonOf(state: SchoolState, target: LessonRef): Lesson | undefined {
  const lesson = state.lessons[lessonKey(target.language, target.lessonId)];
  return lesson;
}

/** Applies one contribution. The state passed in is never changed. */
export function apply(state: SchoolState, c: Contribution): ApplyResult<SchoolState> {
  const withLesson = (lesson: Lesson): SchoolState => ({ ...state, lessons: { ...state.lessons, [lessonKey(lesson.language, lesson.id)]: lesson } });
  switch (c.kind) {
    case "lesson-new": {
      const key = lessonKey(c.lesson.language, c.lesson.id);
      const ck = curriculumKey(c.lesson.language, c.lesson.level);
      const shipped = Object.entries(state.known).some(([k, ids]) => k.startsWith(`${c.lesson.language}/`) && ids.includes(c.lesson.id));
      if (state.lessons[key] || shipped) return fail(`lesson.id: a lesson "${c.lesson.id}" already exists in ${c.lesson.language}`);
      if (!getLanguage(c.lesson.language)) return fail(`lesson.language: unknown language`);
      return { ok: true, value: { ...withLesson(c.lesson), known: { ...state.known, [ck]: [...(state.known[ck] ?? []), c.lesson.id] } } };
    }
    case "lesson-edit":
    case "translation":
    case "recording": {
      const lesson = lessonOf(state, c.target);
      if (!lesson) return fail(`target: the lesson "${c.target.lessonId}" is not here`);
      const result = c.kind === "lesson-edit" ? applyLessonOps(lesson, c.ops) : c.kind === "translation" ? applyTranslation(lesson, c.locale, c.texts) : applyTakes(lesson, c.takes);
      return result.ok ? { ok: true, value: withLesson(result.value) } : result;
    }
    case "curriculum": {
      const key = curriculumKey(c.language, c.level);
      const known = new Set(state.known[key] ?? []);
      const unknown = c.lessonIds.filter((id) => !known.has(id));
      if (unknown.length) return fail(...unknown.map((id) => `lessonIds: no lesson "${id}" in ${key}`));
      return { ok: true, value: { ...state, curricula: { ...state.curricula, [key]: [...c.lessonIds] } } };
    }
    case "game": {
      const art: readonly string[] = GAME_ART;
      const pictures = [c.game.player.art, ...c.game.things.map((t) => t.art), ...c.game.rules.flatMap((r) => [r.when, r.if, ...r.do].map((x) => ("art" in x ? x.art : undefined)))].filter((a): a is string => !!a);
      if (pictures.some((a) => !art.includes(a))) return fail("game: a picture the game maker does not have");
      return { ok: true, value: { ...state, games: [...state.games.filter((g) => g.id !== c.game.id), c.game] } };
    }
    case "lexicon": {
      const errors = checkLexicon(c.proposal);
      if (errors.length) return fail(...errors);
      return { ok: true, value: { ...state, lexicon: [...state.lexicon, { id: c.id, proposal: c.proposal }] } };
    }
    case "wish":
      return { ok: true, value: { ...state, wishes: [...state.wishes, { id: c.id, wish: c.wish }] } };
    case "book-new": {
      const { language, id } = c.book;
      if (!getLanguage(language)) return fail("book.language: unknown language");
      if ((state.knownBooks[language] ?? []).includes(id) || state.books.some((b) => b.language === language && b.id === id)) return fail(`book.id: a book "${id}" already exists in ${language}`);
      // Pictures are named by emoji, as everywhere in a contribution; recordings never travel inside a book.
      const pictures = [c.book.cover, ...c.book.pages.flatMap((p) => p.panels.flatMap((panel) => panel.scene))];
      if (pictures.some((e) => !pictureKeySchema.safeParse(e).success)) return fail("book: a picture is named by its emoji, never by an address");
      if (c.book.pages.some((p) => p.audioUrl)) return fail("book.pages: recordings do not travel inside a book");
      return { ok: true, value: { ...state, books: [...state.books, c.book], knownBooks: { ...state.knownBooks, [language]: [...(state.knownBooks[language] ?? []), id] } } };
    }
  }
}

export type Conflict = { kind: "none" } | { kind: "changed" } | { kind: "missing" };

/**
 * Whether the content a contribution was made against changed since: the lesson's hash (or the
 * order's) differs, or the lesson is not on this device at all. A changed target is not refused —
 * the change may still apply cleanly — but the teacher is told to look at the preview.
 */
export function conflicts(state: SchoolState, c: Contribution): Conflict {
  if (c.kind === "lesson-edit" || c.kind === "translation" || c.kind === "recording") {
    const lesson = lessonOf(state, c.target);
    if (!lesson) return { kind: "missing" };
    return lessonHash(lesson) === c.target.hash ? { kind: "none" } : { kind: "changed" };
  }
  if (c.kind === "curriculum") {
    const current = state.curricula[curriculumKey(c.language, c.level)];
    if (!current) return { kind: "missing" };
    return orderHash(current) === c.base ? { kind: "none" } : { kind: "changed" };
  }
  return { kind: "none" };
}

/** Applies contributions in order; those that do not apply are reported and skipped, never half-applied. */
export function applyAll(state: SchoolState, list: readonly Contribution[]): { state: SchoolState; applied: string[]; failed: { id: string; errors: string[] }[] } {
  let current = state;
  const applied: string[] = [];
  const failed: { id: string; errors: string[] }[] = [];
  for (const c of list) {
    const result = apply(current, c);
    if (result.ok) {
      current = result.value;
      applied.push(c.id);
    } else failed.push({ id: c.id, errors: result.errors });
  }
  return { state: current, applied, failed };
}

/** The lesson a contribution changes, if it changes one. */
export function targetOf(c: Contribution): { language: string; lessonId: string } | null {
  if (c.kind === "lesson-new") return { language: c.lesson.language, lessonId: c.lesson.id };
  if (c.kind === "lesson-edit" || c.kind === "translation" || c.kind === "recording") return c.target;
  return null;
}
