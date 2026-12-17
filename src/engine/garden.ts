/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The word garden (pure). Every word a child meets is planted; each time it is remembered it
 * grows one stage, seed to sprout to flower to tree to star, and rests a little longer before
 * it is thirsty again. This is spaced repetition told as a garden.
 *
 * Three rules keep it kind:
 *  - Nothing dies or shrinks. A word that was not remembered falls asleep and wakes the next
 *    time it is remembered; it never loses a stage and nothing is taken away.
 *  - There are no streaks and no debts. A day without the garden costs nothing: thirsty
 *    plants wait, and a round is always small.
 *  - When today's round is done the garden says so, and asks for nothing more.
 *
 * How long a plant rests is worked out by FSRS (garden-schedule.ts), in whole days. The stage is
 * only the picture of how far a word has come; it does not set the rest. The stage and the
 * "asleep" flag follow the same simple rules as before, so nothing a child sees has changed
 * except which words are thirsty today. (The first version used a fixed Leitner ladder; its
 * numbers live on only as the starting point when an old plant is migrated.)
 */
import { memoryOf, parseMemory, scheduleReview, type Memory } from "@/engine/garden-schedule";

export const STAGES = ["seed", "sprout", "flower", "tree", "star"] as const;
export type Stage = (typeof STAGES)[number];
export const TOP_STAGE = STAGES.length - 1;

export interface Plant {
  /** Index into STAGES. */
  stage: number;
  /** Day number on which the plant is thirsty again. */
  due: number;
  /** Day number on which the word was planted. */
  planted: number;
  /** True after a miss, until the word is remembered again. */
  asleep: boolean;
  /**
   * The FSRS memory of the word (garden-schedule.ts). Absent on plants saved before FSRS; it is
   * derived from the rest of the record the first time the word is answered.
   */
  memory?: Memory;
}
export type Garden = Record<string, Plant>;

/** Whole days since 1970 in the device's own calendar, so "tomorrow" starts at local midnight. */
export function dayNumber(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

export function isThirsty(plant: Plant, today: number): boolean {
  return plant.due <= today;
}

/**
 * Waters one word. Remembered: a sleeping plant wakes (and keeps its stage), a waking one grows
 * a stage. Not remembered: the plant sleeps and loses nothing. In both cases FSRS decides on which
 * day the word is thirsty again (always at least tomorrow).
 */
export function water(plant: Plant | undefined, remembered: boolean, today: number): Plant {
  const { memory, due } = scheduleReview(plant ? memoryOf(plant) : undefined, remembered ? "remembered" : "forgot", today);
  if (!plant) {
    return { stage: remembered ? 1 : 0, due, planted: today, asleep: !remembered, memory };
  }
  if (!remembered) return { ...plant, due, asleep: true, memory };
  const stage = plant.asleep ? plant.stage : Math.min(TOP_STAGE, plant.stage + 1);
  return { ...plant, stage, due, asleep: false, memory };
}

export interface RoundOptions {
  /** Most words in one round. */
  size?: number;
  /** Most new words planted on one day. */
  newPerDay?: number;
}

/**
 * Today's round: the thirstiest plants first (longest waiting), then a few new seeds, in the
 * order the words are given. Empty when the garden needs nothing more today.
 */
export function todaysRound(garden: Garden, wordIds: string[], today: number, options: RoundOptions = {}): string[] {
  const size = options.size ?? 6;
  const newPerDay = options.newPerDay ?? 3;
  const known = new Set(wordIds);
  const thirsty = Object.entries(garden)
    .filter(([id, plant]) => known.has(id) && isThirsty(plant, today))
    .sort(([a, pa], [b, pb]) => pa.due - pb.due || a.localeCompare(b))
    .map(([id]) => id);
  const plantedToday = Object.values(garden).filter((p) => p.planted === today).length;
  const seeds = wordIds.filter((id) => !garden[id]).slice(0, Math.max(0, newPerDay - plantedToday));
  return [...thirsty, ...seeds].slice(0, size);
}

/** A small deterministic generator, so the same word on the same day shows the same choices. */
function seeded(text: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export interface WordRef {
  id: string;
  category: string;
}

/**
 * The answer and two other words to choose between, in a shuffled but repeatable order. The
 * others come from the same category when it has enough words (a red apple among fruit is a
 * fairer question than a red apple among numbers).
 */
export function choicesFor(id: string, words: WordRef[], today: number, count = 3): string[] {
  const target = words.find((w) => w.id === id);
  if (!target) return [id];
  const random = seeded(`${id}:${today}`);
  const shuffle = <T>(list: T[]): T[] => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const same = shuffle(words.filter((w) => w.id !== id && w.category === target.category));
  const rest = shuffle(words.filter((w) => w.id !== id && w.category !== target.category));
  return shuffle([id, ...[...same, ...rest].slice(0, count - 1).map((w) => w.id)]);
}

export interface Constellation {
  category: string;
  /** Words of this category that exist in the language. */
  total: number;
  planted: number;
  stars: number;
  /** Every word of the category is a star: the constellation is whole. */
  complete: boolean;
}

/** The night sky: one constellation per category, lit by the words that became stars. */
export function constellations(garden: Garden, words: WordRef[]): Constellation[] {
  const order: string[] = [];
  const byCategory = new Map<string, Constellation>();
  for (const word of words) {
    if (!byCategory.has(word.category)) {
      order.push(word.category);
      byCategory.set(word.category, { category: word.category, total: 0, planted: 0, stars: 0, complete: false });
    }
    const c = byCategory.get(word.category)!;
    c.total += 1;
    const plant = garden[word.id];
    if (plant) {
      c.planted += 1;
      if (plant.stage === TOP_STAGE) c.stars += 1;
    }
  }
  return order.map((category) => {
    const c = byCategory.get(category)!;
    return { ...c, complete: c.total > 0 && c.stars === c.total };
  });
}

/** Reads a stored garden defensively; anything malformed is simply not planted. */
export function parseGarden(value: unknown): Garden {
  const garden: Garden = {};
  if (!value || typeof value !== "object") return garden;
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!raw || typeof raw !== "object") continue;
    const p = raw as Record<string, unknown>;
    if (!Number.isInteger(p.stage) || !Number.isInteger(p.due) || !Number.isInteger(p.planted)) continue;
    const stage = p.stage as number;
    if (stage < 0 || stage > TOP_STAGE) continue;
    const plant: Plant = { stage, due: p.due as number, planted: p.planted as number, asleep: p.asleep === true };
    const memory = parseMemory(p.memory);
    if (memory) plant.memory = memory;
    garden[id] = plant;
  }
  return garden;
}
