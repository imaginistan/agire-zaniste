/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Deterministic fallback used when no LLM provider is configured, and as a
 * guaranteed path for teachers who prefer typing a simple list. It works in the
 * browser and on the server. Input format (one card per line):
 *
 *   Title of the lesson
 *   word = meaning = 🍎
 *   word = meaning
 *   ---                      (optional: everything below is a story)
 *   Story sentence one. = 🍎
 *   ? Question text | correct answer | wrong answer | wrong answer
 *
 * Meaning is the word's meaning in the teacher's interface language: with `uiLocale` (and a
 * lesson language that differs from it) it goes into the lesson's translation layer for that
 * locale, as the prompt's meaning and the hint, while the hint in the lesson itself shows the word
 * in the learned language. Without `uiLocale` it is used as the hint, as before. Options for a
 * vocabulary card are built from the other lines' emoji/words so each card has three choices.
 *
 * Creative types use the same "one line per thing" idea:
 *   steps   Step sentence = 🧂        (plus optional "? question | right | wrong" lines)
 *   song    One lyric line = 🍎       (one card per line; the teacher records each line)
 *   memory  word = 🐱  or  word = other word   (the two halves of a pair)
 *   sort    Group = 🍎: item = 🍎, item = 🍇   (one basket per line, 2–4 baskets)
 */
import type { Level } from "@/content/schema/levels";
import type { Card, Lesson, LessonType, SortGroup, Subject } from "@/content/schema/lesson.schema";
import { parseLesson } from "@/content/schema/lesson.schema";
import { emojiForWord } from "@/lib/lexicon/lexicon";
import { splitOutsideFormulas } from "@/engine/formula";

export interface StructuredInput {
  text: string;
  language: string;
  level: Level;
  type: LessonType;
  subject?: Subject;
  contributorName?: string;
  today: string;
  /** The teacher's interface language: the language the "meaning" column is written in. */
  uiLocale?: string;
}

export function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || `lesson-${Date.now().toString(36)}`;
}

export function parseStructuredLesson(input: StructuredInput): { ok: true; lesson: Lesson } | { ok: false; errors: string[] } {
  const lines = input.text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { ok: false, errors: ["error.structuredFormat"] };

  const [title, ...rest] = lines;
  const vocab: { word: string; meaning: string; emoji?: string }[] = [];
  const pages: { text: string; emoji?: string }[] = [];
  const questions: { text: string; options: string[] }[] = [];
  let inStory = false;

  for (const line of rest) {
    if (line === "---") {
      inStory = true;
      continue;
    }
    if (line.startsWith("?")) {
      const [q, ...opts] = splitOutsideFormulas(line.slice(1), "|").map((s) => s.trim());
      if (q && opts.length >= 2) questions.push({ text: q, options: opts });
      continue;
    }
    const parts = splitOutsideFormulas(line, "=").map((s) => s.trim());
    if (inStory || input.type === "story") {
      pages.push({ text: parts[0], emoji: parts[1] || undefined });
    } else {
      vocab.push({ word: parts[0], meaning: parts[1] ?? "", emoji: parts[2] || undefined });
    }
  }

  // Offline lexicon: a word the lexicon knows gets its picture even when the teacher typed none.
  for (const v of vocab) if (!v.emoji) v.emoji = emojiForWord(v.word, input.language);
  for (const p of pages) if (!p.emoji) p.emoji = emojiForWord(p.text, input.language);

  const items: Card[] = [];
  let groups: SortGroup[] | undefined;
  const meaningLocale = input.uiLocale && input.uiLocale !== input.language ? input.uiLocale : undefined;
  const meanings: NonNullable<Lesson["translations"]>[string]["items"] = {};
  if (input.type === "sort") {
    groups = [];
    for (const line of rest) {
      const colon = line.indexOf(":");
      if (colon < 0) continue;
      const [label, emoji] = line.slice(0, colon).split("=").map((x) => x.trim());
      const groupId = `g${groups.length + 1}`;
      groups.push({ id: groupId, label, emoji: emoji || undefined });
      for (const raw of line.slice(colon + 1).split(",").map((x) => x.trim()).filter(Boolean)) {
        items.push({ id: `c${items.length + 1}`, prompt: { ...face(raw), audioUrl: null }, group: groupId });
      }
    }
  } else if (input.type === "memory") {
    vocab.forEach((v, i) =>
      items.push({ id: `c${i + 1}`, prompt: { text: v.word, audioUrl: null }, match: { ...face(v.meaning || v.emoji || v.word), audioUrl: null } }),
    );
  } else if (input.type === "song") {
    vocab.forEach((v, i) => items.push({ id: `l${i + 1}`, prompt: { text: v.word, emoji: emojiOf(v.meaning) ?? v.emoji, audioUrl: null } }));
  } else if (input.type === "steps") {
    vocab.forEach((v, i) =>
      items.push({ id: `p${i + 1}`, prompt: { text: title, audioUrl: null }, storyPages: [{ text: v.word, emoji: emojiOf(v.meaning) ?? v.emoji, audioUrl: null }] }),
    );
    questions.forEach((q, i) => items.push(questionCard(`q${i + 1}`, q.text, q.options)));
  } else if (input.type === "logic") {
    questions.forEach((q, i) => items.push(questionCard(`q${i + 1}`, q.text, q.options)));
  } else if (input.type === "story") {
    pages.forEach((p, i) => items.push({ id: `p${i + 1}`, prompt: { text: title, emoji: p.emoji, audioUrl: null }, storyPages: [{ ...p, audioUrl: null }] }));
    questions.forEach((q, i) => items.push(questionCard(`q${i + 1}`, q.text, q.options)));
  } else {
    vocab.forEach((entry, i) => {
      const distractors = vocab.filter((v) => v !== entry);
      const picks = [distractors[i % Math.max(1, distractors.length)], distractors[(i + 1) % Math.max(1, distractors.length)]].filter(
        (d, idx, arr) => d && arr.indexOf(d) === idx,
      );
      const choices = [entry, ...picks];
      const rotated = [...choices.slice(i % choices.length), ...choices.slice(0, i % choices.length)];
      const id = `c${i + 1}`;
      if (meaningLocale && entry.meaning) meanings[id] = { prompt: entry.meaning, hint: `${entry.emoji ?? ""} ${entry.meaning}`.trim() };
      items.push({
        id,
        prompt: { text: entry.word, audioUrl: null },
        options: rotated.map((c, j) => ({ id: `o${j + 1}`, text: c.emoji ? undefined : c.meaning || c.word, emoji: c.emoji, audioUrl: null })),
        correctOptionId: `o${rotated.indexOf(entry) + 1}`,
        // The lesson's own hint stays in the learned language; the meaning lives in the translation layer.
        hint: entry.meaning ? `${entry.emoji ?? ""} ${meaningLocale ? entry.word : entry.meaning}`.trim() : undefined,
      });
    });
    questions.forEach((q, i) => items.push(questionCard(`q${i + 1}`, q.text, q.options)));
  }

  const lesson = {
    schemaVersion: "1.0",
    id: slugify(title),
    language: input.language,
    level: input.level,
    type: input.type,
    subject: input.subject ?? "language",
    ...(groups ? { groups } : {}),
    title,
    description: title,
    contributor: { name: input.contributorName?.trim() || "—" },
    license: "CC-BY-SA-4.0",
    version: 1,
    createdAt: input.today,
    needsReview: true,
    rewards: { starsPerCorrect: 2, bonusForPerfect: 3 },
    items,
    ...(meaningLocale && Object.keys(meanings).length > 0 ? { translations: { [meaningLocale]: { items: meanings } } } : {}),
  };
  return parseLesson(lesson);
}

function questionCard(id: string, text: string, options: string[]): Card {
  return {
    id,
    prompt: { text, audioUrl: null },
    options: options.slice(0, 4).map((o, j) => ({ id: `o${j + 1}`, text: o, audioUrl: null })),
    correctOptionId: "o1",
  };
}

const EMOJI = /\p{Extended_Pictographic}/u;

function emojiOf(value: string | undefined): string | undefined {
  return value && EMOJI.test(value) && !/[\p{L}\p{N}]/u.test(value) ? value : undefined;
}

/** "sêv = 🍎" → text + emoji, "🍎" → emoji only, "sêv" → text only. */
function face(raw: string): { text?: string; emoji?: string } {
  const [a, b] = splitOutsideFormulas(raw, "=").map((x) => x.trim());
  if (b) return { text: a, emoji: emojiOf(b) ?? undefined };
  return emojiOf(a) ? { emoji: a } : { text: a };
}
