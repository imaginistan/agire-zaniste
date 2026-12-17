/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Which pictures a contribution may name. A teacher changes a picture by naming what it shows, so
 * the pictures on offer are those of the lexicon's concepts and categories and of the game maker,
 * all of which have light art; a lesson may also keep any picture it already shows. Anything else
 * (an emoji a model made up, a smuggled address) is refused when the contribution is applied.
 */
import type { Lesson } from "@/content/schema/lesson.schema";
import { GAME_ART } from "@/engine/blocks/game";
import { lexicon } from "@/lib/lexicon/lexicon";

export const KNOWN_PICTURES: ReadonlySet<string> = new Set<string>([
  ...lexicon.concepts.map((c) => c.emoji),
  ...lexicon.categories.map((c) => c.emoji),
  ...GAME_ART,
]);

/** Every picture key a lesson shows today. */
export function picturesOf(lesson: Lesson): Set<string> {
  const out = new Set<string>();
  const add = (emoji?: string) => emoji && out.add(emoji);
  for (const group of lesson.groups ?? []) add(group.emoji);
  for (const card of lesson.items) {
    add(card.prompt.emoji);
    add(card.match?.emoji);
    card.options?.forEach((o) => add(o.emoji));
    card.storyPages?.forEach((p) => add(p.emoji));
  }
  return out;
}

export function pictureAllowed(emoji: string, lesson?: Lesson): boolean {
  return KNOWN_PICTURES.has(emoji) || (lesson ? picturesOf(lesson).has(emoji) : false);
}
