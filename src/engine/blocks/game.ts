/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The game maker's block language: a game is a small grid with a player and things, plus rules
 * of the form "WHEN something happens, IF a condition holds, DO these actions". The interpreter is
 * pure and deterministic (seeded randomness), so a game behaves the same on every device and in
 * the tests.
 */
import { z } from "zod";

export const COLS = 8;
export const ROWS = 6;
export const KEYS = ["up", "down", "left", "right"] as const;
export type Key = (typeof KEYS)[number];
const DELTA: Record<Key, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const art = z.string().min(1).max(16);

/** The pictures the game maker offers (each has light art); games made in the workshop use only these. */
export const GAME_ART = ["🐱", "👧", "👦", "🐶", "🍎", "🍌", "⭐", "🐝", "🪨", "🌳", "💧", "🔑", "🏠", "⚽", "🦋", "🐟", "🌞", "🎈"] as const;
const cell = { x: z.number().int().min(0).max(COLS - 1), y: z.number().int().min(0).max(ROWS - 1) };

export const eventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("start") }),
  z.object({ type: z.literal("key"), key: z.enum(KEYS) }),
  z.object({ type: z.literal("touch"), art }),
  z.object({ type: z.literal("every"), seconds: z.number().int().min(1).max(10) }),
  z.object({ type: z.literal("score"), value: z.number().int().min(1).max(99) }),
]);

export const conditionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("always") }),
  z.object({ type: z.literal("scoreAtLeast"), value: z.number().int().min(0).max(99) }),
  z.object({ type: z.literal("noneLeft"), art }),
]);

export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("move"), key: z.enum(KEYS) }),
  z.object({ type: z.literal("stepBack") }),
  z.object({ type: z.literal("score"), amount: z.number().int().min(-10).max(10) }),
  z.object({ type: z.literal("say"), text: z.string().max(80) }),
  z.object({ type: z.literal("removeTouched") }),
  z.object({ type: z.literal("spawn"), art }),
  z.object({ type: z.literal("wander"), art }),
  z.object({ type: z.literal("sound"), tone: z.enum(["tap", "correct", "wrong"]) }),
  z.object({ type: z.literal("win") }),
  z.object({ type: z.literal("lose") }),
]);

export const ruleSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  when: eventSchema,
  if: conditionSchema,
  do: z.array(actionSchema).min(1).max(8),
});

export const gameSchema = z.object({
  version: z.literal(1),
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().max(80),
  player: z.object({ art, ...cell }),
  things: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), art, ...cell })).max(COLS * ROWS),
  rules: z.array(ruleSchema).max(30),
});

export type GameEvent = z.infer<typeof eventSchema>;
export type Condition = z.infer<typeof conditionSchema>;
export type Action = z.infer<typeof actionSchema>;
export type Rule = z.infer<typeof ruleSchema>;
export type Game = z.infer<typeof gameSchema>;
export type Thing = Game["things"][number];

export interface PlayState {
  player: { x: number; y: number };
  previous: { x: number; y: number };
  things: Thing[];
  score: number;
  said: string;
  status: "playing" | "won" | "lost";
  /** Seconds played; drives "every N seconds" rules. */
  time: number;
  /** Score rules that already fired, so "when the score reaches 5" fires once. */
  reached: number[];
  seed: number;
  /** Sounds the screen should play for the last update. */
  sounds: ("tap" | "correct" | "wrong")[];
  spawned: number;
}

const MAX_CHAIN = 20;

function random(state: PlayState): number {
  state.seed = (state.seed * 1103515245 + 12345) >>> 0;
  return state.seed / 2 ** 32;
}

function freeCells(state: PlayState): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) if (!(state.player.x === x && state.player.y === y) && !state.things.some((t) => t.x === x && t.y === y)) out.push({ x, y });
  return out;
}

function holds(cond: Condition, state: PlayState): boolean {
  switch (cond.type) {
    case "always":
      return true;
    case "scoreAtLeast":
      return state.score >= cond.value;
    case "noneLeft":
      return !state.things.some((t) => t.art === cond.art);
  }
}

function matches(event: GameEvent, happened: GameEvent): boolean {
  if (event.type !== happened.type) return false;
  switch (event.type) {
    case "key":
      return event.key === (happened as typeof event).key;
    case "touch":
      return event.art === (happened as typeof event).art;
    case "every":
      return event.seconds === (happened as typeof event).seconds;
    case "score":
      return event.value === (happened as typeof event).value;
    default:
      return true;
  }
}

export function startGame(game: Game, seed = 7): PlayState {
  const state: PlayState = {
    player: { x: game.player.x, y: game.player.y },
    previous: { x: game.player.x, y: game.player.y },
    things: game.things.map((t) => ({ ...t })),
    score: 0,
    said: "",
    status: "playing",
    time: 0,
    reached: [],
    seed,
    sounds: [],
    spawned: 0,
  };
  return fire(game, state, { type: "start" });
}

/** Runs every rule listening for `happened`, then the touch and score events those rules cause. */
function fire(game: Game, input: PlayState, happened: GameEvent, touched?: Thing, depth = 0): PlayState {
  if (input.status !== "playing" || depth > MAX_CHAIN) return input;
  let state: PlayState = { ...input, sounds: depth === 0 ? [] : input.sounds, things: [...input.things], player: { ...input.player } };
  const scoreBefore = state.score;
  for (const rule of game.rules) {
    if (state.status !== "playing") break;
    if (!matches(rule.when, happened) || !holds(rule.if, state)) continue;
    for (const action of rule.do) {
      const before = { ...state.player };
      state = act(game, state, action, touched);
      if (state.status !== "playing") break;
      // Moving onto a thing touches it at once; reaching a score is announced after this event's rules.
      if (state.player.x !== before.x || state.player.y !== before.y) state = afterMove(game, state, depth);
    }
  }
  return state.score !== scoreBefore ? afterScore(game, state, depth) : state;
}

function afterMove(game: Game, state: PlayState, depth: number): PlayState {
  const hit = state.things.find((t) => t.x === state.player.x && t.y === state.player.y);
  return hit ? fire(game, state, { type: "touch", art: hit.art }, hit, depth + 1) : state;
}

function afterScore(game: Game, state: PlayState, depth: number): PlayState {
  let s = state;
  for (const rule of game.rules) {
    if (rule.when.type === "score" && s.score >= rule.when.value && !s.reached.includes(rule.when.value)) {
      s = { ...s, reached: [...s.reached, rule.when.value] };
      s = fire(game, s, rule.when, undefined, depth + 1);
    }
  }
  return s;
}

function act(game: Game, state: PlayState, action: Action, touched?: Thing): PlayState {
  const s = { ...state };
  switch (action.type) {
    case "move": {
      const [dx, dy] = DELTA[action.key];
      const x = Math.min(COLS - 1, Math.max(0, s.player.x + dx));
      const y = Math.min(ROWS - 1, Math.max(0, s.player.y + dy));
      s.previous = { ...s.player };
      s.player = { x, y };
      return s;
    }
    case "stepBack":
      s.player = { ...s.previous };
      return s;
    case "score":
      s.score = Math.max(0, s.score + action.amount);
      return s;
    case "say":
      s.said = action.text;
      return s;
    case "removeTouched":
      if (touched) s.things = s.things.filter((t) => t.id !== touched.id);
      return s;
    case "spawn": {
      const free = freeCells(s);
      if (free.length === 0) return s;
      const spot = free[Math.floor(random(s) * free.length)];
      s.spawned += 1;
      s.things = [...s.things, { id: `spawned-${s.spawned}`, art: action.art, ...spot }];
      return s;
    }
    case "wander":
      s.things = s.things.map((t) => {
        if (t.art !== action.art) return t;
        const [dx, dy] = DELTA[KEYS[Math.floor(random(s) * 4)]];
        const x = Math.min(COLS - 1, Math.max(0, t.x + dx));
        const y = Math.min(ROWS - 1, Math.max(0, t.y + dy));
        return { ...t, x, y };
      });
      // A thing that wanders onto the player touches it too.
      {
        const hit = s.things.find((t) => t.art === action.art && t.x === s.player.x && t.y === s.player.y);
        if (hit) return fire(game, s, { type: "touch", art: hit.art }, hit, 1);
      }
      return s;
    case "sound":
      s.sounds = [...s.sounds, action.tone];
      return s;
    case "win":
      s.status = "won";
      return s;
    case "lose":
      s.status = "lost";
      return s;
  }
}

export function pressKey(game: Game, state: PlayState, key: Key): PlayState {
  return fire(game, state, { type: "key", key });
}

/** Advances the clock; "every N seconds" rules fire each time a multiple of N is passed. */
export function tick(game: Game, state: PlayState, seconds: number): PlayState {
  if (state.status !== "playing") return state;
  const before = state.time;
  let s: PlayState = { ...state, time: before + seconds, sounds: [] };
  const periods = [...new Set(game.rules.filter((r) => r.when.type === "every").map((r) => (r.when as { seconds: number }).seconds))];
  for (const n of periods) {
    const crossings = Math.floor(s.time / n) - Math.floor(before / n);
    for (let i = 0; i < crossings && s.status === "playing"; i++) {
      const sounds = s.sounds;
      s = fire(game, s, { type: "every", seconds: n });
      s = { ...s, sounds: [...sounds, ...s.sounds] };
    }
  }
  return s;
}

/** The ids of the ready-made games, for code that needs to know them without their texts (content validation). */
export const TEMPLATE_IDS = ["collect-apples", "bee-chase", "robot-to-apple"] as const;

/** Every piece of text in the ready-made games; the caller supplies it in the interface language. */
export interface TemplateTexts {
  collectTitle: string;
  collectEat: string;
  cheer: string;
  beesTitle: string;
  beesSting: string;
  beesStar: string;
  robotTitle: string;
  robotWall: string;
}

/** Ready-made games children can play, read and change. */
export function templates(texts: TemplateTexts): Game[] {
  const apples = [
    [2, 1],
    [5, 1],
    [1, 4],
    [6, 4],
    [4, 3],
  ].map(([x, y], i) => ({ id: `apple-${i + 1}`, art: "🍎", x, y }));
  const arrows: Rule[] = KEYS.map((key) => ({ id: `move-${key}`, when: { type: "key", key }, if: { type: "always" }, do: [{ type: "move", key }] }));
  return [
    {
      version: 1,
      id: "collect-apples",
      title: texts.collectTitle,
      player: { art: "🐱", x: 0, y: 0 },
      things: [...apples, { id: "stone-1", art: "🪨", x: 3, y: 2 }, { id: "stone-2", art: "🪨", x: 3, y: 3 }],
      rules: [
        ...arrows,
        { id: "eat", when: { type: "touch", art: "🍎" }, if: { type: "always" }, do: [{ type: "removeTouched" }, { type: "score", amount: 1 }, { type: "say", text: texts.collectEat }, { type: "sound", tone: "correct" }] },
        { id: "stone", when: { type: "touch", art: "🪨" }, if: { type: "always" }, do: [{ type: "stepBack" }, { type: "sound", tone: "wrong" }] },
        { id: "done", when: { type: "touch", art: "🍎" }, if: { type: "noneLeft", art: "🍎" }, do: [{ type: "say", text: texts.cheer }, { type: "win" }] },
      ],
    },
    {
      version: 1,
      id: "bee-chase",
      title: texts.beesTitle,
      player: { art: "👧", x: 0, y: 5 },
      things: [
        { id: "bee-1", art: "🐝", x: 4, y: 2 },
        { id: "bee-2", art: "🐝", x: 6, y: 4 },
        { id: "star", art: "⭐", x: 7, y: 0 },
      ],
      rules: [
        ...arrows,
        { id: "bees", when: { type: "every", seconds: 1 }, if: { type: "always" }, do: [{ type: "wander", art: "🐝" }] },
        { id: "stung", when: { type: "touch", art: "🐝" }, if: { type: "always" }, do: [{ type: "say", text: texts.beesSting }, { type: "sound", tone: "wrong" }, { type: "lose" }] },
        { id: "star", when: { type: "touch", art: "⭐" }, if: { type: "always" }, do: [{ type: "say", text: texts.beesStar }, { type: "sound", tone: "correct" }, { type: "win" }] },
      ],
    },
    {
      version: 1,
      id: "robot-to-apple",
      title: texts.robotTitle,
      player: { art: "🤖", x: 0, y: 0 },
      things: [
        { id: "wall-1", art: "🪨", x: 2, y: 0 },
        { id: "wall-2", art: "🪨", x: 2, y: 1 },
        { id: "wall-3", art: "🪨", x: 2, y: 2 },
        { id: "wall-4", art: "🪨", x: 5, y: 3 },
        { id: "wall-5", art: "🪨", x: 5, y: 4 },
        { id: "apple", art: "🍎", x: 6, y: 2 },
      ],
      rules: [
        ...arrows,
        { id: "wall", when: { type: "touch", art: "🪨" }, if: { type: "always" }, do: [{ type: "stepBack" }, { type: "say", text: texts.robotWall }, { type: "sound", tone: "wrong" }] },
        { id: "apple", when: { type: "touch", art: "🍎" }, if: { type: "always" }, do: [{ type: "removeTouched" }, { type: "say", text: texts.cheer }, { type: "sound", tone: "correct" }, { type: "win" }] },
      ],
    },
  ];
}
