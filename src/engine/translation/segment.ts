/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Segmentation: a source text (a chapter of a book, a lesson, a library book, an interface message
 * file) becomes an ordered list of sentences with stable ids, and a skeleton that remembers
 * everything around them (headings, list marks, code, blank lines), so the translated text can be
 * put back together in the same shape.
 *
 *  - A *unit* is one paragraph or one field (a book panel's text, a card's prompt, a message key).
 *    A unit is split into sentences; each sentence is one *segment*. Joining the segments of a
 *    unit with their `joiner`s gives the unit back.
 *  - A segment's id comes from its own text (a hash) plus how often the same text came before, so
 *    the id does not move when other sentences are added or removed (see align.ts).
 *  - Chapters come from the text (Markdown headings, "Chapter …" lines, book pages, message
 *    groups) and are cut into parts of at most MAX_SEGMENTS_PER_CHAPTER segments, so a 100-page
 *    book is never shown as one long list.
 *
 * Pure: no I/O.
 */
import type { Book } from "@/content/schema/book.schema";
import type { Lesson } from "@/content/schema/lesson.schema";
import { textHash } from "@/engine/translation/text";

export const SOURCE_FORMATS = ["text", "markdown", "book", "lesson", "messages"] as const;
export type SourceFormat = (typeof SOURCE_FORMATS)[number];

/** A chapter part is cut here; one screen never holds more segments than this. */
export const MAX_SEGMENTS_PER_CHAPTER = 40;
/** Book pages per chapter part. */
export const BOOK_PAGES_PER_CHAPTER = 10;

export interface Segment {
  /** Stable id: s + 12 hex digits of the source hash, then -n for the n-th repeat of the same text. */
  id: string;
  /** textHash of the source sentence. */
  hash: string;
  /** The unit (paragraph or field) the sentence belongs to. */
  unit: string;
  /** Index into `chapters`. */
  chapter: number;
  source: string;
  /** The whitespace that followed the sentence inside its unit ("" for the last one). */
  joiner: string;
}

export interface Chapter {
  /** The chapter's own title from the text, or "" (the screen then says "Part n"). */
  title: string;
  /** 1 for the first part of a chapter, 2 … when a long chapter was cut. */
  part: number;
}

/** One piece of the source's shape: a unit to translate, or text that stays as it is. */
export interface Block {
  unit?: string;
  fixed?: string;
  /** Text before the unit on its line (a Markdown heading or list mark, a quote mark). */
  lead: string;
  /** Text after the block up to the next one (line breaks, blank lines). */
  after: string;
}

export interface Segmented {
  segments: Segment[];
  chapters: Chapter[];
  skeleton: Block[];
}

/** Short words that end with a full stop without ending a sentence. */
const ABBREVIATIONS = new Set(["dr", "mr", "mrs", "ms", "st", "prof", "vb", "vs", "örn", "bkz", "nr", "no", "sn", "doç", "yrd", "etc", "e.g", "i.e", "hz", "mîn", "hwd"]);

/** A sentence end: one or more end marks, closing quotes or brackets, then whitespace. */
const SENTENCE_END = /[.!?…؟]+["'”’»)\]]*(\s+)/g;

/**
 * Splits a paragraph into sentences. A full stop after a known abbreviation, a single capital
 * (an initial) or a number followed by a lower-case word ("1. sınıf") does not end a sentence, and
 * nothing ends before a lower-case letter. Scripts without case (Arabic, Persian, Sorani) split at
 * every end mark followed by a space.
 */
export function splitSentences(text: string): { text: string; joiner: string }[] {
  const out: { text: string; joiner: string }[] = [];
  let start = 0;
  for (const m of text.matchAll(SENTENCE_END)) {
    const space = m[1];
    const after = m.index + m[0].length;
    const next = text[after];
    if (next === undefined) break;
    if (/\p{Ll}/u.test(next)) continue;
    const before = text.slice(start, m.index);
    if (m[0].trim().startsWith(".") && m[0].trim().replace(/["'”’»)\]]/g, "") === ".") {
      const lastWord = before.match(/([\p{L}.]+)$/u)?.[1] ?? "";
      if (ABBREVIATIONS.has(lastWord.toLowerCase())) continue;
      if (/^\p{Lu}$/u.test(lastWord)) continue;
    }
    const end = after - space.length;
    const sentence = text.slice(start, end);
    if (sentence.trim()) out.push({ text: sentence, joiner: space });
    start = after;
  }
  const rest = text.slice(start);
  if (rest.trim() || out.length === 0) out.push({ text: rest, joiner: "" });
  else if (out.length) out[out.length - 1] = { ...out[out.length - 1], joiner: "" };
  return out;
}

interface RawUnit {
  unit: string;
  text: string;
  /** Starts a new chapter with this title. */
  chapterTitle?: string;
  /** Starts a new chapter part without a title of its own (book pages, message groups). */
  newChapter?: boolean;
}

/** Turns units into segments, chapters and stable ids. */
function build(units: RawUnit[], skeleton: Block[]): Segmented {
  const segments: Segment[] = [];
  const chapters: Chapter[] = [];
  const seen = new Map<string, number>();
  let chapterTitle = "";
  let part = 0;
  let inPart = 0;
  const open = (title: string, nextPart: number) => {
    chapters.push({ title, part: nextPart });
    part = nextPart;
    inPart = 0;
  };
  for (const raw of units) {
    const sentences = splitSentences(raw.text);
    if (raw.chapterTitle !== undefined) {
      chapterTitle = raw.chapterTitle;
      if (chapters.length === 0 || inPart > 0) open(chapterTitle, 1);
      else chapters[chapters.length - 1] = { title: chapterTitle, part: 1 };
    } else if (chapters.length === 0) open(chapterTitle, 1);
    else if (raw.newChapter && inPart > 0) open(chapterTitle, 1);
    else if (inPart > 0 && inPart + sentences.length > MAX_SEGMENTS_PER_CHAPTER) open(chapterTitle, part + 1);
    for (const s of sentences) {
      const hash = textHash(s.text);
      const n = seen.get(hash) ?? 0;
      seen.set(hash, n + 1);
      segments.push({ id: `s${hash.slice(0, 12)}${n ? `-${n}` : ""}`, hash, unit: raw.unit, chapter: chapters.length - 1, source: s.text, joiner: s.joiner });
      inPart++;
    }
  }
  if (chapters.length === 0) chapters.push({ title: "", part: 1 });
  return { segments, chapters, skeleton };
}

const FENCE = /^\s*(```|~~~)/;
const HEADING = /^(#{1,6}[ \t]+)(.*?)\s*#*\s*$/;
const LIST_ITEM = /^(\s*(?:[-*+]|\d{1,3}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?)(.+)$/;
const QUOTE = /^(\s*>[ \t]?)(.+)$/;
const FIXED_LINE = /^\s*(\||<[a-zA-Z/!]|([-*_][ \t]*){3,}$|!\[)/;
/** A plain-text chapter heading: a short line that starts with a word for "chapter" or "part". */
const CHAPTER_LINE = /^(chapter|part|bölüm|kısım|beş|beşa|fesl|fasil|بەشی|بەش|فصل|الفصل)\b[^\n]{0,70}$/iu;

/**
 * Plain text and Markdown. Paragraph lines are joined with a space (hard wraps inside a paragraph
 * are not kept); headings, list items and quotes are units of their own with the mark kept in the
 * skeleton; fenced code, tables, HTML and rules stay as they are and are never translated.
 */
export function segmentText(text: string, markdown: boolean): Segmented {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const units: RawUnit[] = [];
  const skeleton: Block[] = [];
  let i = 0;
  let n = 0;
  const pushBlock = (block: Omit<Block, "after">, endLine: number) => {
    let j = endLine + 1;
    while (j < lines.length && lines[j].trim() === "") j++;
    const after = "\n".repeat(Math.min(j, lines.length - 1) - endLine);
    skeleton.push({ ...block, after });
    return j;
  };
  // Leading blank lines.
  let lead = "";
  while (i < lines.length && lines[i].trim() === "") {
    lead += "\n";
    i++;
  }
  if (lead) skeleton.push({ fixed: "", lead: "", after: lead });
  while (i < lines.length) {
    const line = lines[i];
    if (markdown && FENCE.test(line)) {
      const fence = line.trim().slice(0, 3);
      let j = i + 1;
      while (j < lines.length && !lines[j].trim().startsWith(fence)) j++;
      const end = Math.min(j, lines.length - 1);
      i = pushBlock({ fixed: lines.slice(i, end + 1).join("\n"), lead: "" }, end);
      continue;
    }
    if (markdown && FIXED_LINE.test(line)) {
      i = pushBlock({ fixed: line, lead: "" }, i);
      continue;
    }
    const unit = `p${n++}`;
    const heading = markdown ? HEADING.exec(line) : null;
    if (heading) {
      const level = heading[1].trim().length;
      units.push({ unit, text: heading[2], ...(level <= 2 ? { chapterTitle: heading[2] } : {}) });
      i = pushBlock({ unit, lead: heading[1] }, i);
      continue;
    }
    const item = markdown ? (LIST_ITEM.exec(line) ?? QUOTE.exec(line)) : null;
    if (item) {
      units.push({ unit, text: item[2] });
      i = pushBlock({ unit, lead: item[1] }, i);
      continue;
    }
    if (!markdown && CHAPTER_LINE.test(line.trim()) && (i + 1 >= lines.length || lines[i + 1].trim() === "")) {
      units.push({ unit, text: line.trim(), chapterTitle: line.trim() });
      i = pushBlock({ unit, lead: line.slice(0, line.length - line.trimStart().length) }, i);
      continue;
    }
    // A paragraph: lines up to a blank line or a line that starts something else.
    let j = i;
    const parts: string[] = [];
    while (j < lines.length && lines[j].trim() !== "") {
      if (j > i && markdown && (HEADING.test(lines[j]) || LIST_ITEM.test(lines[j]) || QUOTE.test(lines[j]) || FENCE.test(lines[j]) || FIXED_LINE.test(lines[j]))) break;
      parts.push(lines[j].trim());
      j++;
    }
    const indent = line.slice(0, line.length - line.trimStart().length);
    units.push({ unit, text: parts.join(" ") });
    i = pushBlock({ unit, lead: indent }, j - 1);
  }
  return build(units, skeleton);
}

/** A library book: title, description, then every panel's speaker and text; ten pages per chapter part. */
export function segmentBook(book: Book): Segmented {
  const units: RawUnit[] = [{ unit: "title", text: book.title }];
  if (book.description.trim()) units.push({ unit: "description", text: book.description });
  book.pages.forEach((page, p) => {
    page.panels.forEach((panel, q) => {
      const first = q === 0 && p > 0 && p % BOOK_PAGES_PER_CHAPTER === 0;
      if (panel.speaker?.trim()) units.push({ unit: `pages.${p}.panels.${q}.speaker`, text: panel.speaker, newChapter: first });
      units.push({ unit: `pages.${p}.panels.${q}.text`, text: panel.text, newChapter: first && !panel.speaker?.trim() });
    });
  });
  return build(units, units.map((u) => ({ unit: u.unit, lead: "", after: "" })));
}

/** A lesson: title, description, sort groups, then every text of every card (by card id). */
export function segmentLesson(lesson: Lesson): Segmented {
  const units: RawUnit[] = [{ unit: "title", text: lesson.title }];
  if (lesson.description.trim()) units.push({ unit: "description", text: lesson.description });
  for (const g of lesson.groups ?? []) units.push({ unit: `groups.${g.id}.label`, text: g.label });
  for (const card of lesson.items) {
    const at = `items.${card.id}`;
    if (card.prompt.text?.trim()) units.push({ unit: `${at}.prompt`, text: card.prompt.text });
    if (card.match?.text?.trim()) units.push({ unit: `${at}.match`, text: card.match.text });
    for (const o of card.options ?? []) if (o.text?.trim()) units.push({ unit: `${at}.options.${o.id}`, text: o.text });
    (card.storyPages ?? []).forEach((page, k) => units.push({ unit: `${at}.storyPages.${k}`, text: page.text }));
    if (card.hint?.trim()) units.push({ unit: `${at}.hint`, text: card.hint });
    if (card.explanation?.trim()) units.push({ unit: `${at}.explanation`, text: card.explanation });
  }
  return build(units, units.map((u) => ({ unit: u.unit, lead: "", after: "" })));
}

/** An interface message file (flat keys to strings); a new chapter part starts with each key group. */
export function segmentMessages(messages: Record<string, string>): Segmented {
  const units: RawUnit[] = [];
  let group = "";
  for (const [key, value] of Object.entries(messages)) {
    if (typeof value !== "string" || !value.trim()) continue;
    const g = key.split(".")[0];
    units.push({ unit: key, text: value, ...(g !== group ? { chapterTitle: g } : {}) });
    group = g;
  }
  return build(units, units.map((u) => ({ unit: u.unit, lead: "", after: "" })));
}

/** The units in skeleton order with the given text per segment, joined back together. */
export function unitTexts(segments: readonly Segment[], textOf: (s: Segment) => string): Map<string, string> {
  const out = new Map<string, string>();
  for (const s of segments) out.set(s.unit, (out.get(s.unit) ?? "") + textOf(s) + s.joiner);
  return out;
}

/** Plain text or Markdown put back together from the skeleton. */
export function rebuildText(skeleton: readonly Block[], units: ReadonlyMap<string, string>): string {
  return skeleton.map((b) => (b.unit !== undefined ? b.lead + (units.get(b.unit) ?? "") : (b.fixed ?? "")) + b.after).join("");
}
