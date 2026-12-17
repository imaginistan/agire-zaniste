/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { findLessonEntry } from "@/content/registry";
import { DIMENSIONS, pickText, unitsInOrder } from "@/content/schema/track.schema";
import { getTrack, listTracks } from "@/content/tracks";
import { pressKey, startGame, templates as buildTemplates, type Key, type TemplateTexts } from "@/engine/blocks/game";

const TEXTS: TemplateTexts = { collectTitle: "a", collectEat: "b", cheer: "c", beesTitle: "d", beesSting: "e", beesStar: "f", robotTitle: "g", robotWall: "h" };
const templates = () => buildTemplates(TEXTS);

describe("AI education track", () => {
  const track = getTrack("ai");

  it("loads and has three levels, one to three, in teaching order", () => {
    expect(track).not.toBeNull();
    expect(listTracks().map((t) => t.id)).toContain("ai");
    expect(track!.levels.map((l) => [l.level, l.stage])).toEqual([
      [1, "understand"],
      [2, "apply"],
      [3, "create"],
    ]);
    expect(unitsInOrder(track!)).toHaveLength(12);
  });

  it("every unit lesson exists in its language and at the level's number", () => {
    for (const level of track!.levels)
      for (const unit of level.units)
        for (const [lang, ids] of Object.entries(unit.lessons))
          for (const id of ids) {
            const entry = findLessonEntry(lang, id);
            expect(entry, `${unit.id} ${lang}/${id}`).toBeDefined();
            expect(entry!.level).toBe(level.level);
            expect(entry!.subject).toBe("ai");
          }
  });

  it("every unit has a lesson or an activity in each content language, plus an unplugged activity and a check", () => {
    for (const { unit } of unitsInOrder(track!)) {
      for (const lang of track!.contentLanguages) expect((unit.lessons[lang]?.length ?? 0) > 0 || Boolean(unit.activity), `${unit.id} ${lang}`).toBe(true);
      expect(unit.unplugged.en.length).toBeGreaterThan(20);
      expect(unit.check.en.length).toBeGreaterThan(10);
    }
  });

  it("covers all four UNESCO dimensions at every level", () => {
    for (const level of track!.levels) expect(new Set(level.units.flatMap((u) => u.dimensions))).toEqual(new Set(DIMENSIONS));
  });

  it("game activities point at real templates", () => {
    const ids = new Set(templates().map((g) => g.id));
    for (const { unit } of unitsInOrder(track!)) if (unit.activity?.template) expect(ids.has(unit.activity.template), unit.id).toBe(true);
  });

  it("texts fall back to the learned language, then the English original, never to another variety", () => {
    const text = { en: "Goal", "ku-kurmanji": "Armanc", tr: "Hedef" };
    expect(pickText(text, "tr")).toEqual({ text: "Hedef", lang: "tr" });
    expect(pickText(text, "ar")).toEqual({ text: "Goal", lang: "en" });
    // No variety stands in for another: Zazaki falls to the English original, labelled by the UI…
    expect(pickText(text, "ku-zazaki")).toEqual({ text: "Goal", lang: "en" });
    // …unless the child learns a language the text exists in (one of the pair, not a third).
    expect(pickText(text, "ku-zazaki", "ku-kurmanji")).toEqual({ text: "Armanc", lang: "ku-kurmanji" });
    expect(pickText(text, "tr", "ku-kurmanji")).toEqual({ text: "Hedef", lang: "tr" });
  });
});

describe("robot-to-apple template", () => {
  const robot = templates().find((g) => g.id === "robot-to-apple")!;
  const walk = (keys: Key[]) => keys.reduce((s, k) => pressKey(robot, s, k), startGame(robot));

  it("a wall stops the robot", () => {
    const s = walk(["right", "right"]);
    expect(s.player).toEqual({ x: 1, y: 0 });
    expect(s.said).toBe(TEXTS.robotWall);
  });
  it("the right commands reach the apple and win", () => {
    const s = walk(["down", "down", "down", "right", "right", "right", "right", "up", "right", "right"]);
    expect(s.status).toBe("won");
  });
});
