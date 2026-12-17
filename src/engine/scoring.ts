/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Pure scoring rules. No React, no storage.
 *
 * - correct on the 1st attempt  → starsPerCorrect points
 * - correct on the 2nd attempt  → half of that (rounded down, at least 1)
 * - later attempts              → 0 points, but the card still completes
 * - every scorable card correct on the first try → bonusForPerfect
 * - lesson stars (0–3) come from the ratio of points to the maximum.
 */
import type { Card, Lesson } from "@/content/schema/lesson.schema";

export interface Rewards {
  starsPerCorrect: number;
  bonusForPerfect: number;
}

export function isScorable(card: Card): boolean {
  return Array.isArray(card.options) && card.options.length > 0 && !!card.correctOptionId;
}

export function pointsForAttempt(attempt: number, rewards: Rewards): number {
  if (attempt <= 1) return rewards.starsPerCorrect;
  if (attempt === 2) return Math.max(1, Math.floor(rewards.starsPerCorrect / 2));
  return 0;
}

export function maxScore(lesson: Pick<Lesson, "items" | "rewards">): number {
  const scorable = lesson.items.filter(isScorable).length;
  return scorable * lesson.rewards.starsPerCorrect + (scorable > 0 ? lesson.rewards.bonusForPerfect : 0);
}

/** 0–3 stars for a finished lesson. A lesson with nothing to answer (pure reading) earns 3 on completion. */
export function starsForScore(score: number, max: number): 0 | 1 | 2 | 3 {
  if (max <= 0) return 3;
  const ratio = score / max;
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.6) return 2;
  if (score > 0) return 1;
  return 0;
}
