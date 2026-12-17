/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { balanceLab, collisionLab, gravityLab, runFor } from "@/engine/lab/experiments";
import { TEMPLATE_IDS, gameSchema, pressKey, startGame, templates as buildTemplates, tick, type Game, type Key, type TemplateTexts } from "@/engine/blocks/game";

describe("physics lab (Matter.js, headless)", () => {
  it("without air a heavy stone and a light ball land together; air slows the feather", () => {
    const vacuum = gravityLab({ air: false });
    runFor(vacuum, 3);
    expect(vacuum.landed.stone).not.toBeNull();
    expect(Math.abs(vacuum.landed.stone! - vacuum.landed.ball!)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(vacuum.landed.stone! - vacuum.landed.feather!)).toBeLessThanOrEqual(0.02);
    const air = gravityLab({ air: true });
    runFor(air, 4);
    expect(air.landed.feather!).toBeGreaterThan(air.landed.stone! + 0.5);
  });
  it("everything falls slower on the Moon", () => {
    const earth = gravityLab({ planet: "earth" });
    const moon = gravityLab({ planet: "moon" });
    runFor(earth, 3);
    runFor(moon, 6);
    // Fall time grows with 1/√g: about 2.5× on the Moon.
    expect(moon.landed.stone! / earth.landed.stone!).toBeGreaterThan(2.2);
    expect(moon.landed.stone! / earth.landed.stone!).toBeLessThan(2.8);
  });
  it("carts collide like the textbook says", () => {
    const same = collisionLab({ right: "same" });
    runFor(same, 1.2);
    expect(same.speeds()).toEqual({ left: 0, right: 6 });
    const heavy = collisionLab({ right: "heavy" });
    runFor(heavy, 1.2);
    expect(heavy.speeds()).toEqual({ left: -3, right: 3 });
  });
  it("the seesaw balances when mass × distance is equal on both sides", () => {
    const balanced = balanceLab();
    balanced.addWeight(-1, 2);
    balanced.addWeight(2, 1);
    runFor(balanced, 4);
    expect(balanced.torque()).toBe(0);
    expect(Math.abs(balanced.angle())).toBeLessThan(2);
    // Order and timing do not matter: the beam returns to level once the effects are equal.
    const slow = balanceLab();
    slow.addWeight(-1, 3);
    runFor(slow, 1.5);
    expect(slow.angle()).toBeLessThan(-5);
    slow.addWeight(3, 1);
    runFor(slow, 6);
    expect(Math.abs(slow.angle())).toBeLessThan(2);
    const tipped = balanceLab();
    tipped.addWeight(-1, 2);
    tipped.addWeight(1, 1);
    runFor(tipped, 4);
    expect(tipped.torque()).toBeLessThan(0);
    expect(tipped.angle()).toBeLessThan(-2);
  });
});

const TEXTS: TemplateTexts = {
  collectTitle: "Collect the apples",
  collectEat: "apple!",
  cheer: "Well done!",
  beesTitle: "Run from the bees",
  beesSting: "Ouch!",
  beesStar: "Star!",
  robotTitle: "Robot and apple",
  robotWall: "Wall!",
};
const templates = () => buildTemplates(TEXTS);

describe("block games", () => {
  const [apples, bees] = templates();
  const walk = (game: Game, keys: Key[], seed?: number) => keys.reduce((s, k) => pressKey(game, s, k), startGame(game, seed));

  it("template ids match the exported list", () => {
    expect(templates().map((g) => g.id)).toEqual([...TEMPLATE_IDS]);
  });
  it("templates are valid games", () => {
    for (const game of templates()) expect(gameSchema.safeParse(game).success, game.id).toBe(true);
  });
  it("arrow rules move the player, touching an apple scores and removes it", () => {
    const s = walk(apples, ["right", "right", "down"]);
    expect(s.player).toEqual({ x: 2, y: 1 });
    expect(s.score).toBe(1);
    expect(s.said).toBe("apple!");
    expect(s.things.some((t) => t.id === "apple-1")).toBe(false);
    expect(s.sounds).toContain("correct");
  });
  it("a stone rule sends the player back where it came from", () => {
    const s = walk(apples, ["down", "down", "right", "right", "right"]);
    expect(s.player).toEqual({ x: 2, y: 2 });
  });
  it("collecting the last apple wins", () => {
    const path: Key[] = ["right", "right", "down", "right", "right", "right", "down", "down", "left", "down", "right", "right", "left", "left", "left", "left", "left"];
    const s = walk(apples, path);
    expect(s.score).toBe(5);
    expect(s.status).toBe("won");
    expect(pressKey(apples, s, "up")).toEqual(s);
  });
  it("without arrow rules nothing moves: children write the rules", () => {
    const silent: Game = { ...apples, rules: apples.rules.filter((r) => r.when.type !== "key") };
    expect(walk(silent, ["right", "down"]).player).toEqual({ x: 0, y: 0 });
  });
  it("bees wander every second and are the same on every device (seeded)", () => {
    const a = tick(bees, startGame(bees, 3), 5);
    const b = tick(bees, startGame(bees, 3), 5);
    expect(a.things).toEqual(b.things);
    expect(a.things).not.toEqual(bees.things);
    expect(tick(bees, startGame(bees, 3), 0.5).things).toEqual(bees.things);
  });
  it("score events fire once when the score is reached", () => {
    const game: Game = {
      ...apples,
      rules: [...apples.rules.filter((r) => r.id !== "done"), { id: "two", when: { type: "score", value: 2 }, if: { type: "always" }, do: [{ type: "spawn", art: "⭐" }, { type: "say", text: "2!" }] }],
    };
    const s = walk(game, ["right", "right", "down", "right", "right", "right"]);
    expect(s.score).toBe(2);
    expect(s.said).toBe("2!");
    expect(s.things.filter((t) => t.art === "⭐")).toHaveLength(1);
  });
  it("a rule that triggers itself cannot freeze the game", () => {
    const loop: Game = {
      ...apples,
      things: [{ id: "a", art: "🍎", x: 1, y: 0 }],
      rules: [
        { id: "r", when: { type: "key", key: "right" }, if: { type: "always" }, do: [{ type: "move", key: "right" }] },
        { id: "bounce", when: { type: "touch", art: "🍎" }, if: { type: "always" }, do: [{ type: "stepBack" }, { type: "move", key: "right" }] },
      ],
    };
    expect(() => walk(loop, ["right"])).not.toThrow();
  });
});
