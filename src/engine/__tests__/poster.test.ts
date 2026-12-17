/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { sha256Hex } from "@/credentials/encoding";
import { lightSignature } from "@/engine/light-signature";
import type { Garden } from "@/engine/garden";
import {
  MAX_ITEMS,
  POSTER_HEIGHT,
  POSTER_WIDTH,
  SIZES,
  addItem,
  canMakePoster,
  canonicalPoster,
  emptyPoster,
  inkLetter,
  itemSize,
  moveBy,
  moveTo,
  parsePoster,
  posterWords,
  repeatItem,
  resize,
  rotate,
  setGround,
  setInk,
  takeOff,
  toFront,
} from "@/engine/poster";

const plant = (stage: number) => ({ stage, due: 0, planted: 0, asleep: false });
const garden: Garden = { red: plant(4), blue: plant(2), green: plant(1), cat: plant(3), dog: plant(0) };

describe("poster poem", () => {
  it("uses only words the child grew to a flower or beyond", () => {
    expect(posterWords(garden, ["red", "blue", "green", "cat", "dog", "unknown"])).toEqual(["red", "blue", "cat"]);
    expect(canMakePoster(garden)).toBe(true);
    expect(canMakePoster({ red: plant(4), blue: plant(2), green: plant(1) })).toBe(false);
  });

  it("drops new items onto the canvas, one under another, and stops at twelve", () => {
    let poster = emptyPoster("ku-kurmanji");
    for (let n = 0; n < MAX_ITEMS + 3; n++) poster = addItem(poster, n % 2 ? "picture" : "word", "red");
    expect(poster.items.length).toBe(MAX_ITEMS);
    expect(new Set(poster.items.map((i) => i.id)).size).toBe(MAX_ITEMS);
    expect(poster.items[0]).toMatchObject({ id: "i1", kind: "word", x: POSTER_WIDTH / 2, y: 72, size: 2, rotation: 0, ink: "a" });
    expect(poster.items[1]).toMatchObject({ id: "i2", kind: "picture", y: 124, ink: "b" });
    for (const item of poster.items) expect(item.y).toBeLessThan(POSTER_HEIGHT);
  });

  it("moves items but never off the canvas", () => {
    let poster = addItem(emptyPoster("ku-sorani"), "word", "red");
    poster = moveBy(poster, "i1", 12, -12);
    expect(poster.items[0]).toMatchObject({ x: 192, y: 60 });
    poster = moveTo(poster, "i1", -50, 9999.6);
    expect(poster.items[0]).toMatchObject({ x: 0, y: POSTER_HEIGHT });
    expect(moveBy(poster, "missing", 1, 1)).toBe(poster);
  });

  it("sizes within the steps and turns in whole steps, wrapping round", () => {
    let poster = addItem(emptyPoster("fa"), "word", "red");
    poster = resize(poster, "i1", 10);
    expect(poster.items[0].size).toBe(SIZES.length - 1);
    poster = resize(poster, "i1", -99);
    expect(poster.items[0].size).toBe(0);
    poster = rotate(poster, "i1", -1);
    expect(poster.items[0].rotation).toBe(-15);
    poster = rotate(poster, "i1", 13);
    expect(poster.items[0].rotation).toBe(180);
    poster = rotate(poster, "i1", 1);
    expect(poster.items[0].rotation).toBe(-165);
  });

  it("repeats a word beside itself, colours it, and brings things to the front", () => {
    let poster = addItem(emptyPoster("ar"), "word", "red");
    poster = repeatItem(setInk(poster, "i1", "e"), "i1");
    expect(poster.items[1]).toMatchObject({ id: "i2", wordId: "red", ink: "e", x: poster.items[0].x + 24, y: poster.items[0].y + 24 });
    poster = addItem(poster, "word", "blue");
    poster = toFront(poster, "i1");
    expect(poster.items.map((i) => i.id)).toEqual(["i2", "i3", "i1"]);
    expect(takeOff(poster, "i3").items.map((i) => i.id)).toEqual(["i2", "i1"]);
    const after = addItem(takeOff(poster, "i3"), "word", "cat");
    expect(new Set(after.items.map((i) => i.id)).size).toBe(after.items.length);
  });

  it("keeps ink legible: bright on dark grounds, deep on wool", () => {
    expect(inkLetter("c", "night")).toBe("c");
    expect(inkLetter("c", "wool")).toBe("C");
    expect(setGround(emptyPoster("ar"), "wool").ground).toBe("wool");
  });

  it("makes a picture a little larger than a word of the same size", () => {
    const poster = addItem(addItem(emptyPoster("ar"), "word", "red"), "picture", "red");
    expect(itemSize(poster.items[0])).toBe(SIZES[2]);
    expect(itemSize(poster.items[1])).toBe(50);
  });

  it("seals what the poster shows, not how it was made", async () => {
    const a = moveTo(addItem(emptyPoster("ku-kurmanji"), "word", "red"), "i1", 100, 100);
    // The same picture reached another way, with different bookkeeping ids.
    let b = addItem(addItem(emptyPoster("ku-kurmanji"), "word", "blue"), "word", "red");
    b = moveTo(takeOff(b, "i1"), "i2", 100, 100);
    b = { ...b, items: b.items.map((i) => ({ ...i, ink: "a" as const })) };
    expect(canonicalPoster(a)).toBe(canonicalPoster(b));
    const sealA = lightSignature(await sha256Hex(canonicalPoster(a)));
    expect(lightSignature(await sha256Hex(canonicalPoster(b)))).toEqual(sealA);
    expect(lightSignature(await sha256Hex(canonicalPoster(moveBy(a, "i1", 12, 0))))).not.toEqual(sealA);
    expect(lightSignature(await sha256Hex(canonicalPoster(setGround(a, "wool"))))).not.toEqual(sealA);
  });

  it("reads a stored poster defensively", () => {
    expect(parsePoster(null)).toBeNull();
    expect(parsePoster({ language: "../x", items: [] })).toBeNull();
    const parsed = parsePoster({
      language: "ku-sorani",
      ground: "lava",
      items: [
        { id: "i1", kind: "word", wordId: "red", x: 500, y: -3, size: 9, rotation: 200, ink: "b" },
        { id: "i1", kind: "word", wordId: "red", x: 1, y: 1, size: 1, rotation: 0, ink: "b" },
        { id: "i2", kind: "sticker", wordId: "red", x: 1, y: 1, size: 1, rotation: 0, ink: "b" },
        { id: "i3", kind: "word", wordId: "<script>", x: 1, y: 1, size: 1, rotation: 0, ink: "b" },
        { id: "i4", kind: "picture", wordId: "cat", x: 10, y: 10, size: 1, rotation: 0, ink: "z" },
      ],
    });
    expect(parsed).toEqual({ language: "ku-sorani", ground: "night", items: [{ id: "i1", kind: "word", wordId: "red", x: POSTER_WIDTH, y: 0, size: SIZES.length - 1, rotation: -165, ink: "b" }] });
  });
});
