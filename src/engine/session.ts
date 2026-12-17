/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The game session state machine, written as a pure reducer so it can be
 * driven by React's useReducer, by tests, or by any other renderer.
 *
 *   idle → presenting → awaiting → feedback → (presenting | completed)
 *
 * Cards with options are "questions"; cards without options (story pages)
 * are "reading" cards that complete on `next`.
 */
import type { Card, Lesson } from "@/content/schema/lesson.schema";
import { isScorable, maxScore, pointsForAttempt, starsForScore } from "@/engine/scoring";

export type SessionState = "idle" | "presenting" | "awaiting" | "feedback" | "completed";

export interface LastAnswer {
  cardId: string;
  optionId: string;
  correct: boolean;
  attempt: number;
  pointsAwarded: number;
}

export interface GameSession {
  state: SessionState;
  lessonId: string;
  index: number;
  /** attempts per card id */
  attempts: Record<string, number>;
  /** cards answered correctly (or read) */
  completed: Record<string, true>;
  /** whether a scorable card was solved on the first attempt */
  firstTry: Record<string, boolean>;
  score: number;
  maxScore: number;
  lastAnswer: LastAnswer | null;
  startedAt: number | null;
  finishedAt: number | null;
}

export type GameAction =
  | { type: "start"; now?: number }
  | { type: "answer"; optionId: string; now?: number }
  | { type: "next"; now?: number }
  | { type: "skip"; now?: number }
  | { type: "restart"; now?: number };

export function createSession(lesson: Lesson): GameSession {
  return {
    state: "idle",
    lessonId: lesson.id,
    index: 0,
    attempts: {},
    completed: {},
    firstTry: {},
    score: 0,
    maxScore: maxScore(lesson),
    lastAnswer: null,
    startedAt: null,
    finishedAt: null,
  };
}

export function currentCard(lesson: Lesson, session: GameSession): Card | undefined {
  return lesson.items[session.index];
}

export function progressRatio(lesson: Lesson, session: GameSession): number {
  if (lesson.items.length === 0) return 1;
  return Object.keys(session.completed).length / lesson.items.length;
}

export function sessionStars(session: GameSession): 0 | 1 | 2 | 3 {
  return starsForScore(session.score, session.maxScore);
}

export function gameReducer(lesson: Lesson): (session: GameSession, action: GameAction) => GameSession {
  return (session, action) => {
    const now = action.now ?? Date.now();
    switch (action.type) {
      case "start": {
        if (session.state !== "idle") return session;
        if (lesson.items.length === 0) return { ...session, state: "completed", startedAt: now, finishedAt: now };
        return { ...session, state: "awaiting", startedAt: now };
      }
      case "restart":
        return { ...createSession(lesson), state: "awaiting", startedAt: now };
      case "answer": {
        if (session.state !== "awaiting") return session;
        const card = currentCard(lesson, session);
        if (!card || !isScorable(card)) return session;
        const attempt = (session.attempts[card.id] ?? 0) + 1;
        const correct = action.optionId === card.correctOptionId;
        const attempts = { ...session.attempts, [card.id]: attempt };
        if (!correct) {
          return {
            ...session,
            attempts,
            firstTry: { ...session.firstTry, [card.id]: false },
            lastAnswer: { cardId: card.id, optionId: action.optionId, correct: false, attempt, pointsAwarded: 0 },
          };
        }
        const pointsAwarded = pointsForAttempt(attempt, lesson.rewards);
        const firstTry = { ...session.firstTry, [card.id]: attempt === 1 };
        const completed = { ...session.completed, [card.id]: true as const };
        let score = session.score + pointsAwarded;
        if (allScorableDone(lesson, completed) && everyScorableFirstTry(lesson, firstTry)) {
          score += lesson.rewards.bonusForPerfect;
        }
        return {
          ...session,
          state: "feedback",
          attempts,
          firstTry,
          completed,
          score,
          lastAnswer: { cardId: card.id, optionId: action.optionId, correct: true, attempt, pointsAwarded },
        };
      }
      case "skip": {
        if (session.state !== "awaiting") return session;
        const card = currentCard(lesson, session);
        if (!card) return session;
        const firstTry = { ...session.firstTry, [card.id]: false };
        return advance(lesson, { ...session, firstTry, completed: { ...session.completed, [card.id]: true } }, now);
      }
      case "next": {
        const card = currentCard(lesson, session);
        if (!card) return session;
        if (session.state === "awaiting" && isScorable(card)) return session; // must answer or skip first
        if (session.state !== "awaiting" && session.state !== "feedback") return session;
        const completed = { ...session.completed, [card.id]: true as const };
        return advance(lesson, { ...session, completed }, now);
      }
      default:
        return session;
    }
  };
}

function advance(lesson: Lesson, session: GameSession, now: number): GameSession {
  const nextIndex = session.index + 1;
  if (nextIndex >= lesson.items.length) {
    return { ...session, state: "completed", index: session.index, finishedAt: now, lastAnswer: null };
  }
  return { ...session, state: "awaiting", index: nextIndex, lastAnswer: null };
}

function allScorableDone(lesson: Lesson, completed: Record<string, true>): boolean {
  return lesson.items.filter(isScorable).every((c) => completed[c.id]);
}

function everyScorableFirstTry(lesson: Lesson, firstTry: Record<string, boolean>): boolean {
  return lesson.items.filter(isScorable).every((c) => firstTry[c.id] === true);
}
