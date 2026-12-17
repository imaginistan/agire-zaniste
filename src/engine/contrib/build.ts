/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Builders for the guided (no model) paths: a teacher taps choices and these turn the choices into
 * the pieces of a contribution. Deterministic, so the same taps make the same contribution.
 */
import type { Lesson } from "@/content/schema/lesson.schema";
import { COLS, GAME_ART, KEYS, ROWS, type Game, type Rule } from "@/engine/blocks/game";
import type { NewCard } from "@/engine/contrib/schema";
import { lexicon } from "@/lib/lexicon/lexicon";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";

/** A fresh contribution id ("c-" + 16 base32 characters). */
export function newContributionId(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return `c-${[...random(16)].map((b) => ALPHABET[b & 31]).join("")}`;
}

function uniqueCardId(lesson: Lesson, base: string): string {
  const clean = base.replace(/[^a-z0-9-]/g, "").replace(/^-+/, "").slice(0, 50) || "card";
  let id = clean;
  for (let n = 2; lesson.items.some((c) => c.id === id); n++) id = `${clean}-${n}`;
  return id;
}

/**
 * A new card for a lesson from a lexicon concept, shaped like the lesson's other cards: a word with
 * picture answers (vocabulary, logic), a word ↔ picture pair (memory), a sung line (song), an item
 * for a basket (sort) or a reading page (story, steps). Null when the concept has no word in the
 * lesson's language.
 */
export function cardFromConcept(lesson: Lesson, conceptId: string, group?: string): NewCard | null {
  const concept = lexicon.concepts.find((c) => c.id === conceptId);
  const word = concept?.words[lesson.language];
  if (!concept || !word) return null;
  const id = uniqueCardId(lesson, `k-${concept.id}`);
  switch (lesson.type) {
    case "memory":
      return { id, prompt: { text: word, audioUrl: null }, match: { emoji: concept.emoji, audioUrl: null } };
    case "song":
      return { id, prompt: { text: word, emoji: concept.emoji, audioUrl: null } };
    case "sort":
      return { id, prompt: { text: word, emoji: concept.emoji, audioUrl: null }, group: group ?? lesson.groups?.[0]?.id };
    case "story":
    case "steps":
      return { id, prompt: { audioUrl: null }, storyPages: [{ text: word, emoji: concept.emoji, audioUrl: null }] };
    default: {
      const others = lexicon.concepts.filter((c) => c.category === concept.category && c.id !== concept.id && c.emoji !== concept.emoji).slice(0, 2);
      const fill = others.length < 2 ? lexicon.concepts.filter((c) => c.id !== concept.id && !others.includes(c) && c.emoji !== concept.emoji).slice(0, 2 - others.length) : [];
      const pictures = [concept, ...others, ...fill];
      const at = lesson.items.length % pictures.length;
      const order = [...pictures.slice(1, at + 1), concept, ...pictures.slice(at + 1)];
      const options = order.map((c, i) => ({ id: `o${i + 1}`, emoji: c.emoji, audioUrl: null }));
      return { id, prompt: { text: word, audioUrl: null }, options, correctOptionId: `o${order.indexOf(concept) + 1}` };
    }
  }
}

export const GAME_IDEAS = ["collect", "avoid", "reach"] as const;
export type GameIdea = (typeof GAME_IDEAS)[number];

export interface GameChoices {
  idea: GameIdea;
  player: string;
  thing: string;
  count: number;
  title: string;
  /** Short texts the game says, in the teacher's interface language. */
  texts: { got: string; won: string; lost: string };
  /** Unique id for the game (the caller passes one made with newContributionId). */
  id: string;
}

/** Spread `count` cells over the board, away from the player's corner, deterministically. */
function cells(count: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; out.length < count && i < COLS * ROWS * 3; i++) {
    const x = (2 + i * 3) % COLS;
    const y = (1 + i * 2 + Math.floor(i / COLS)) % ROWS;
    if ((x === 0 && y === 0) || out.some((c) => c.x === x && c.y === y)) continue;
    out.push({ x, y });
  }
  return out;
}

/**
 * A small game for the game maker from three choices: collect things (eat them all to win), avoid
 * things (they wander; reach the star), or reach a goal past walls. Arrow keys move the player.
 * The result is a plain block program, validated by the game maker's own schema.
 */
export function gameFromChoices(choice: GameChoices): Game {
  const allowed: readonly string[] = GAME_ART;
  const player = allowed.includes(choice.player) ? choice.player : GAME_ART[0];
  const thing = allowed.includes(choice.thing) && choice.thing !== player ? choice.thing : GAME_ART.find((a) => a !== player)!;
  const count = Math.max(1, Math.min(10, Math.round(choice.count)));
  const arrows: Rule[] = KEYS.map((key) => ({ id: `move-${key}`, when: { type: "key", key }, if: { type: "always" }, do: [{ type: "move", key }] }));
  const spots = cells(count + 1);
  const base = { version: 1 as const, id: choice.id.replace(/[^a-z0-9-]/g, "") || "game", title: choice.title.slice(0, 80), player: { art: player, x: 0, y: 0 } };
  if (choice.idea === "collect") {
    return {
      ...base,
      things: spots.slice(0, count).map((c, i) => ({ id: `thing-${i + 1}`, art: thing, ...c })),
      rules: [
        ...arrows,
        { id: "get", when: { type: "touch", art: thing }, if: { type: "always" }, do: [{ type: "removeTouched" }, { type: "score", amount: 1 }, { type: "say", text: choice.texts.got.slice(0, 80) }, { type: "sound", tone: "correct" }] },
        { id: "done", when: { type: "touch", art: thing }, if: { type: "noneLeft", art: thing }, do: [{ type: "say", text: choice.texts.won.slice(0, 80) }, { type: "win" }] },
      ],
    };
  }
  const goal = thing === "⭐" ? "🏠" : "⭐";
  if (choice.idea === "avoid") {
    return {
      ...base,
      things: [...spots.slice(0, count).map((c, i) => ({ id: `thing-${i + 1}`, art: thing, ...c })), { id: "goal", art: goal, x: COLS - 1, y: ROWS - 1 }].filter(
        (t, i, all) => all.findIndex((o) => o.x === t.x && o.y === t.y) === i,
      ),
      rules: [
        ...arrows,
        { id: "wander", when: { type: "every", seconds: 1 }, if: { type: "always" }, do: [{ type: "wander", art: thing }] },
        { id: "caught", when: { type: "touch", art: thing }, if: { type: "always" }, do: [{ type: "say", text: choice.texts.lost.slice(0, 80) }, { type: "sound", tone: "wrong" }, { type: "lose" }] },
        { id: "goal", when: { type: "touch", art: goal }, if: { type: "always" }, do: [{ type: "say", text: choice.texts.won.slice(0, 80) }, { type: "sound", tone: "correct" }, { type: "win" }] },
      ],
    };
  }
  return {
    ...base,
    things: [...spots.slice(0, count).map((c, i) => ({ id: `wall-${i + 1}`, art: thing, ...c })), { id: "goal", art: goal, x: COLS - 1, y: ROWS - 1 }].filter(
      (t, i, all) => all.findIndex((o) => o.x === t.x && o.y === t.y) === i,
    ),
    rules: [
      ...arrows,
      { id: "wall", when: { type: "touch", art: thing }, if: { type: "always" }, do: [{ type: "stepBack" }, { type: "sound", tone: "wrong" }] },
      { id: "goal", when: { type: "touch", art: goal }, if: { type: "always" }, do: [{ type: "removeTouched" }, { type: "say", text: choice.texts.won.slice(0, 80) }, { type: "sound", tone: "correct" }, { type: "win" }] },
    ],
  };
}

/** Moves one id up or down in an order (a no-op at the ends). */
export function moveInOrder(ids: readonly string[], id: string, delta: -1 | 1): string[] {
  const i = ids.indexOf(id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= ids.length) return [...ids];
  const out = [...ids];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
