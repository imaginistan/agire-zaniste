/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * When a word of the garden comes back (pure). The resting time of each plant is worked out by
 * FSRS (the Free Spaced Repetition Scheduler, through the `ts-fsrs` library, FSRS-6 model with its
 * published default weights) instead of a fixed ladder: a word that is easy for this child rests
 * longer, a word that keeps slipping comes back sooner.
 *
 * What stays the same for the child, and is enforced here:
 *  - Only two answers exist, as in the garden's question: the right picture (rated "Good") and
 *    another picture (rated "Again"). There is no "hard" or "easy" rating because nothing in the
 *    garden asks for one.
 *  - Time is counted in whole days, passed in by the caller (`today`); this module never reads a
 *    clock. There are no minute-long learning steps: a word is never due again on the same day.
 *  - Nothing here is shown. The stability and difficulty numbers stay in the stored plant; no
 *    screen turns them into a score, a streak or a percentage.
 *  - No network: the scheduler is plain arithmetic running on the device.
 *
 * The stored memory is versioned (`v`). A plant saved before FSRS has no memory; `migrateMemory`
 * derives one from what was stored, the same way every time.
 */
import { Rating, dateChrono, defineScheduler } from "ts-fsrs";
import { FSRS6Model, FSRS6_DEFAULT_WEIGHTS } from "ts-fsrs/models/fsrs-6";
import { schedulerDesiredRetentionMiddleware, schedulerMaximumIntervalMiddleware, schedulerScheduledDaysMiddleware } from "ts-fsrs/middlewares";

export const MEMORY_VERSION = 1;

/** Target chance of remembering a word when it comes back (FSRS default, 90 %). Never shown. */
export const DESIRED_RETENTION = 0.9;
/** No word rests longer than this many days, so a word left alone for a year is not lost for good. */
export const MAXIMUM_INTERVAL = 180;

/** The two answers the garden asks for. */
export type Answer = "remembered" | "forgot";

/** What FSRS remembers about one word, per child and per device. */
export interface Memory {
  /** Format version of this record. */
  v: typeof MEMORY_VERSION;
  /** Days the memory lasts until the chance of recall falls to the target (FSRS "stability"). */
  stability: number;
  /** How hard this word is for this child, 1 (easy) to 10 (hard) (FSRS "difficulty"). */
  difficulty: number;
  /** Day number of the last answer. */
  last: number;
  /** Answers given so far. */
  reps: number;
  /** Times the word was forgotten after being known. */
  lapses: number;
}

export interface Scheduled {
  memory: Memory;
  /** Day number on which the word is thirsty again; always after `today`. */
  due: number;
}

/** The parts of a stored plant that migration reads (the garden's own record, see garden.ts). */
export interface LegacyPlant {
  stage: number;
  due: number;
  planted: number;
  asleep: boolean;
}

const DAY_MS = 86_400_000;
const MIN_STABILITY = 0.01;
const MAX_STABILITY = 36_500;
const MIN_DIFFICULTY = 1;
const MAX_DIFFICULTY = 10;
const MAX_DAY = 1_000_000;

/** Days a plant of each stage was meant to rest in the earlier ladder (the first version of garden.ts). */
const LADDER = [1, 1, 3, 7, 21] as const;

type Scheduler = ReturnType<typeof createScheduler>;
function createScheduler() {
  return defineScheduler({ model: FSRS6Model, chrono: dateChrono })
    .use(schedulerDesiredRetentionMiddleware)
    .use(schedulerScheduledDaysMiddleware)
    .use(schedulerMaximumIntervalMiddleware)
    .create({
      config: {
        weights: FSRS6_DEFAULT_WEIGHTS,
        // No minute-long learning steps: the garden thinks in whole days.
        enableShortTerm: false,
        numRelearningSteps: 0,
        desiredRetention: DESIRED_RETENTION,
        maximumInterval: MAXIMUM_INTERVAL,
      },
    });
}

let scheduler: Scheduler | undefined;
/** Built on first use so that importing this module costs nothing and has no side effect. */
function getScheduler(): Scheduler {
  scheduler ??= createScheduler();
  return scheduler;
}

const toDate = (day: number) => new Date(day * DAY_MS);
const fromDate = (date: Date) => Math.floor(date.getTime() / DAY_MS);
const isDay = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && Math.abs(n) <= MAX_DAY;
const isIn = (n: unknown, min: number, max: number): n is number => typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Reads a stored memory defensively; anything malformed or from another version is `undefined`. */
export function parseMemory(value: unknown): Memory | undefined {
  if (!value || typeof value !== "object") return undefined;
  const m = value as Record<string, unknown>;
  if (m.v !== MEMORY_VERSION) return undefined;
  if (!isIn(m.stability, MIN_STABILITY, MAX_STABILITY) || !isIn(m.difficulty, MIN_DIFFICULTY, MAX_DIFFICULTY)) return undefined;
  if (!isDay(m.last) || !Number.isInteger(m.reps) || !Number.isInteger(m.lapses)) return undefined;
  const reps = m.reps as number;
  const lapses = m.lapses as number;
  if (reps < 0 || lapses < 0 || reps > 100_000 || lapses > 100_000) return undefined;
  return { v: MEMORY_VERSION, stability: m.stability, difficulty: m.difficulty, last: m.last, reps, lapses };
}

/**
 * The memory of a plant saved before FSRS, derived only from what was stored (so it is the same
 * on every device and every time it is run):
 *  - stability is the rest the plant's stage had earned on the old ladder (a sleeping plant starts
 *    again at one day);
 *  - difficulty is the middle of the scale (5), a little higher (7) for a plant that is asleep,
 *    because it was missed last;
 *  - `last` is the day the current rest began, so the stored `due` is kept as it is;
 *  - reps counts the stages grown, lapses is 1 for a sleeping plant.
 */
export function migrateMemory(plant: LegacyPlant): Memory {
  const stage = clamp(Number.isInteger(plant.stage) ? plant.stage : 0, 0, LADDER.length - 1);
  const rest = plant.asleep ? 1 : LADDER[stage];
  const due = isDay(plant.due) ? plant.due : 0;
  const last = isDay(plant.due) ? due - rest : isDay(plant.planted) ? plant.planted : 0;
  return {
    v: MEMORY_VERSION,
    stability: rest,
    difficulty: plant.asleep ? 7 : 5,
    last: clamp(last, -MAX_DAY, MAX_DAY),
    reps: stage,
    lapses: plant.asleep ? 1 : 0,
  };
}

/** The memory a stored plant has, or the one derived from it. */
export function memoryOf(plant: LegacyPlant & { memory?: unknown }): Memory {
  return parseMemory(plant.memory) ?? migrateMemory(plant);
}

/**
 * The next state of one word after an answer on day `today`. `memory` is `undefined` for a word
 * planted just now. The word is due again at least one day later, whatever FSRS says, and a
 * forgotten word comes back sooner than the same word remembered.
 */
export function scheduleReview(memory: Memory | undefined, answer: Answer, today: number): Scheduled {
  const day = isDay(today) ? today : 0;
  const grade = answer === "remembered" ? Rating.Good : Rating.Again;
  try {
    const s = getScheduler();
    // A clock set back before the last answer counts as the same day, not as negative time.
    const now = memory ? Math.max(day, memory.last) : day;
    const card = memory
      ? {
          ...s.newCard({ now: toDate(memory.last) }),
          stability: memory.stability,
          difficulty: memory.difficulty,
          state: 2 as const,
          scheduleStatus: "review" as const,
          lastReviewAt: toDate(memory.last),
          dueAt: toDate(memory.last + 1),
          scheduledDays: 1,
        }
      : s.newCard({ now: toDate(now) });
    const next = s.review({ card, grade, now: toDate(now) }).card;
    const stability = next.stability;
    const difficulty = next.difficulty;
    const interval = fromDate(next.dueAt) - now;
    if (!Number.isFinite(stability) || !Number.isFinite(difficulty) || !Number.isFinite(interval)) throw new Error("FSRS gave a number that is not finite");
    const rest = clamp(Math.round(interval), 1, MAXIMUM_INTERVAL);
    return {
      memory: {
        v: MEMORY_VERSION,
        stability: clamp(stability, MIN_STABILITY, MAX_STABILITY),
        difficulty: clamp(difficulty, MIN_DIFFICULTY, MAX_DIFFICULTY),
        last: now,
        reps: (memory?.reps ?? 0) + 1,
        lapses: (memory?.lapses ?? 0) + (answer === "forgot" && memory && memory.reps > 0 ? 1 : 0),
      },
      due: now + rest,
    };
  } catch {
    // A working, labelled fallback: the fixed one-day, three-day, week ladder of the earlier garden.
    const reps = (memory?.reps ?? 0) + 1;
    const rest = answer === "forgot" ? 1 : LADDER[clamp(reps, 0, LADDER.length - 1)];
    return {
      memory: { v: MEMORY_VERSION, stability: rest, difficulty: memory?.difficulty ?? 5, last: day, reps, lapses: (memory?.lapses ?? 0) + (answer === "forgot" ? 1 : 0) },
      due: day + rest,
    };
  }
}
