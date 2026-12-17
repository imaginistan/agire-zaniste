/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LIGHT_ART, artKey, hasLightArt, lightArtByName, lightArtFor, missingArt, splitEmoji } from "@/components/art/light-art";
import { pictureEmoji, picturesIn } from "@/components/art/light/emoji-scan";
import { keycapOf } from "@/components/art/light/keycap-of";
import { LEGACY_WOVEN_NAMES } from "@/components/art/light/legacy";
import { COLOUR_PICTURE_NAMES } from "@/components/art/light/numbers";
import { pathBounds } from "@/components/art/light/path-bounds";
import { TONES, TONE_HEX, TONE_HEX_PAPER } from "@/components/art/light/types";
import { templates } from "@/engine/blocks/game";

const ROOT = join(__dirname, "../../../..");

/** Every JSON file under content/ that ships (not the generated index or the schemas). */
function contentFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "schema" ? [] : contentFiles(path);
    return name.endsWith(".json") && !["index.json", "zenodo-records.json"].includes(name) ? [path] : [];
  });
}

/** Emoji of one source file that are used as picture keys (palettes, scenes, experiments). */
function sourceEmoji(file: string): string[] {
  const text = readFileSync(join(ROOT, file), "utf8");
  const segments = Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment);
  return segments.filter((g) => /^\p{Extended_Pictographic}/u.test(g) && !/^[©®™]/u.test(g));
}

const OLD_WOVEN_NAMES = ["apple", "cat", "dog", "fish", "tree", "sun", "house", "bird", "horse", "grapes", "banana", "basket", "paw", "milk", "salt", "spoon", "drop", "dove", "down", "sparkle", "star", "night", "boy", "yum", "book", "gear", "mother", "father", "girl", "baby", "hand", "eye", "moon", "cloud", "rain", "snow", "flower", "mountain", "wave", "sheep", "cow", "butterfly", "bee", "bread", "egg", "watermelon", "pear", "tomato", "orange", "pencil", "ball", "car", "key", "magnet", "bulb", "flask", "speaker", "mic", "lock", "flame", "robot", "computer", "leaf", "sprout", "ice", "steam", "stone", "balloon", "microscope", "rainbow", "ear", "battery", "flashlight", "cell", "arrow", "chart", "brain", "shelf", "screen", "feather"];

describe("light art inventory", () => {
  const inventory = new Map<string, string>();
  for (const file of contentFiles(join(ROOT, "content"))) for (const { emoji } of picturesIn(JSON.parse(readFileSync(file, "utf8")))) inventory.set(artKey(emoji), file);
  for (const { emoji } of picturesIn(templates({ collectTitle: "t", collectEat: "e", cheer: "c", beeTitle: "b", beeCatch: "b", robotTitle: "r", robotSay: "r", robotDone: "r" } as never))) inventory.set(artKey(emoji), "src/engine/blocks/game.ts");
  for (const file of ["src/components/game-maker/game-maker.tsx", "src/components/media-studio/media-studio.tsx", "src/components/media-studio/render.ts", "src/engine/lab/experiments.ts"])
    for (const emoji of sourceEmoji(file)) inventory.set(artKey(emoji), file);

  it("is large: shipped content and the built-in games use well over a hundred pictures", () => {
    expect(inventory.size).toBeGreaterThan(100);
  });

  it("has light art for every emoji used as a picture", () => {
    const missing = [...inventory].filter(([emoji]) => !hasLightArt(emoji)).map(([emoji, file]) => `${emoji} (${file})`);
    expect(missing).toEqual([]);
  });

  it("never shows an unknown emoji: the lookup says there is none", () => {
    expect(lightArtFor("🦖")).toBeUndefined();
    expect(hasLightArt("🦖")).toBe(false);
    expect(missingArt("🍎🦖🐱🛸")).toEqual(["🦖", "🛸"]);
  });
});

describe("light art drawings", () => {
  it("has a plain English name and at least one emoji for every picture, all unique", () => {
    const names = new Set<string>();
    const keys = new Set<string>();
    for (const def of LIGHT_ART) {
      expect(def.name, def.name).toMatch(/^[a-z][a-z ]*$/);
      expect(names.has(def.name), `duplicate name ${def.name}`).toBe(false);
      names.add(def.name);
      expect(def.emoji.length, def.name).toBeGreaterThan(0);
      for (const emoji of def.emoji) {
        expect(keys.has(artKey(emoji)), `${emoji} is drawn twice`).toBe(false);
        keys.add(artKey(emoji));
      }
    }
  });

  it("uses only the six colour tokens, at most three per picture, except the documented colour pictures", () => {
    for (const def of LIGHT_ART) {
      const tones = new Set(def.parts.map((p) => p.tone));
      for (const tone of tones) expect(TONES, `${def.name}: ${tone}`).toContain(tone);
      expect(tones.size, def.name).toBeLessThanOrEqual(3);
      if (def.literal) {
        expect(COLOUR_PICTURE_NAMES as readonly string[], `${def.name} has a literal colour but is not a documented colour picture`).toContain(def.name);
        expect(def.literal, def.name).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
    for (const name of COLOUR_PICTURE_NAMES) expect(lightArtByName(name)?.literal, name).toBeDefined();
  });

  it("keeps every path inside the 120 × 120 box with at least 8 units of margin", () => {
    for (const def of LIGHT_ART) {
      expect(def.parts.length, def.name).toBeGreaterThan(0);
      for (const part of def.parts) {
        const b = pathBounds(part.d);
        expect(Number.isFinite(b.minX), `${def.name}: ${part.d}`).toBe(true);
        for (const [edge, value] of Object.entries(b)) {
          expect(value, `${def.name} ${edge}`).toBeGreaterThanOrEqual(8 - 0.5);
          expect(value, `${def.name} ${edge}`).toBeLessThanOrEqual(112 + 0.5);
        }
      }
    }
  });

  it("is strokes only: no path asks for a fill, text or an image", () => {
    for (const def of LIGHT_ART) for (const part of def.parts) expect(part.d, def.name).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9 .,-]+$/);
  });

  it("looks pictures up without the variation selector", () => {
    expect(artKey("☀️")).toBe("☀");
    expect(lightArtFor("☀️")).toBe(lightArtFor("☀"));
    expect(lightArtFor("☀")?.name).toBe("sun");
    expect(lightArtFor("🕊️")).toBe(lightArtFor("🕊"));
    expect(hasLightArt("❄")).toBe(true);
    expect(hasLightArt("❄️")).toBe(true);
  });

  it("answers by name as well as by emoji", () => {
    expect(lightArtByName("apple")?.emoji).toContain("🍎");
    expect(lightArtByName("no such picture")).toBeUndefined();
  });

  it("treats number keycaps as pictures: a digit in a ring", () => {
    for (const digit of "0123456789") {
      expect(keycapOf(`${digit}️⃣`)).toBe(digit);
      expect(keycapOf(`${digit}⃣`)).toBe(digit);
      expect(hasLightArt(`${digit}️⃣`)).toBe(true);
    }
    expect(keycapOf("🔟")).toBe("10");
    expect(keycapOf("🍎")).toBeNull();
  });

  it("splits a string of emoji into pictures and keeps keycaps and joined people whole", () => {
    expect(splitEmoji("🍎🍎🍎")).toEqual(["🍎", "🍎", "🍎"]);
    expect(splitEmoji("🍎 🐱")).toEqual(["🍎", "🐱"]);
    expect(splitEmoji("1️⃣🍎")).toEqual(["1️⃣", "🍎"]);
    expect(splitEmoji("🧑‍🤝‍🧑")).toHaveLength(1);
  });

  it("recolours for light grounds with tokens that pass 4.5:1 on paper", () => {
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    for (const tone of TONES) {
      expect(ratio(TONE_HEX_PAPER[tone], "#F7F5EF"), `paper ${tone}`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(TONE_HEX[tone], "#16203A"), `sky ${tone}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("retired woven pictures", () => {
  it("every old woven name still has a light picture", () => {
    for (const name of OLD_WOVEN_NAMES) {
      const target = LEGACY_WOVEN_NAMES[name];
      expect(target, `old name ${name} has no mapping`).toBeDefined();
      expect(lightArtByName(target), `${name} -> ${target}`).toBeDefined();
    }
    expect(Object.keys(LEGACY_WOVEN_NAMES).sort()).toEqual([...OLD_WOVEN_NAMES].sort());
  });
});

describe("picture strings in content", () => {
  it("finds emoji-only strings and ignores prose", () => {
    expect(pictureEmoji("🍎")).toEqual(["🍎"]);
    expect(pictureEmoji("🍎🍎🍎")).toHaveLength(3);
    expect(pictureEmoji("1️⃣")).toEqual(["1️⃣"]);
    expect(pictureEmoji("Elma 🍎")).toEqual([]);
    expect(pictureEmoji("© 2026")).toEqual([]);
    expect(pictureEmoji("")).toEqual([]);
    expect(picturesIn({ a: { emoji: "🐱" }, b: ["x", "🔥"] })).toEqual([
      { path: "$.a.emoji", emoji: "🐱" },
      { path: "$.b[1]", emoji: "🔥" },
    ]);
  });
});

describe("path bounds", () => {
  it("measures lines, curves, arcs and relative commands", () => {
    expect(pathBounds("M10 20L30 40")).toEqual({ minX: 10, minY: 20, maxX: 30, maxY: 40 });
    expect(pathBounds("M10 20h20v20")).toEqual({ minX: 10, minY: 20, maxX: 30, maxY: 40 });
    const circle = pathBounds("M20 60A40 40 0 1 0 100 60A40 40 0 1 0 20 60z");
    expect(circle.minX).toBeCloseTo(20, 0);
    expect(circle.maxX).toBeCloseTo(100, 0);
    expect(circle.minY).toBeCloseTo(20, 0);
    expect(circle.maxY).toBeCloseTo(100, 0);
    const curve = pathBounds("M0 0C0 100 100 100 100 0");
    expect(curve.maxY).toBeCloseTo(75, 0);
  });
});
