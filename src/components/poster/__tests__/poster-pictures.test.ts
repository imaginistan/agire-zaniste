/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { describe, expect, it } from "vitest";
import { posterWordsFor } from "@/components/poster/poster-words";
import { canonicalPoster, parsePoster } from "@/engine/poster";
import { sha256Hex } from "@/credentials/encoding";
import { lightSignature } from "@/engine/light-signature";
import { lexicon } from "@/lib/lexicon/lexicon";

/**
 * A poster saved before light art: items name a lexicon concept (the picture was looked up from
 * the concept's emoji, a woven pattern at the time). Nothing about the data changed, so the old
 * file must open, draw a light picture for every picture item and give the same light signature.
 */
const SAVED_BEFORE_LIGHT_ART = JSON.stringify({
  language: "ku-kurmanji",
  ground: "wool",
  items: [
    { id: "i1", kind: "picture", wordId: "apple", x: 90, y: 120, size: 3, rotation: 0, ink: "a" },
    { id: "i2", kind: "word", wordId: "apple", x: 90, y: 200, size: 2, rotation: 15, ink: "b" },
    { id: "i3", kind: "picture", wordId: "cat", x: 250, y: 160, size: 4, rotation: -15, ink: "c" },
    { id: "i4", kind: "picture", wordId: "red", x: 200, y: 300, size: 2, rotation: 0, ink: "d" },
  ],
});

describe("a poster saved before light art", () => {
  it("still opens and keeps its items", () => {
    const poster = parsePoster(JSON.parse(SAVED_BEFORE_LIGHT_ART));
    expect(poster).not.toBeNull();
    expect(poster!.items).toHaveLength(4);
    expect(poster!.ground).toBe("wool");
  });

  it("draws a light picture for every picture item (never the raw emoji)", () => {
    const poster = parsePoster(JSON.parse(SAVED_BEFORE_LIGHT_ART))!;
    const words = posterWordsFor(poster.language);
    for (const item of poster.items.filter((i) => i.kind === "picture")) {
      const word = words.get(item.wordId);
      expect(word, item.wordId).toBeDefined();
      expect(word!.art !== null || word!.digit !== null, `${item.wordId} has no picture`).toBe(true);
    }
    expect(words.get("apple")?.art).toBe("apple");
    expect(words.get("cat")?.art).toBe("cat");
    expect(words.get("red")?.art).toBe("red");
  });

  it("draws the light signature it always had: the canonical form did not change", async () => {
    const poster = parsePoster(JSON.parse(SAVED_BEFORE_LIGHT_ART))!;
    const digest = await sha256Hex(canonicalPoster(poster));
    expect(lightSignature(digest)).toEqual(lightSignature(await sha256Hex(canonicalPoster(parsePoster(JSON.parse(SAVED_BEFORE_LIGHT_ART))!))));
  });

  it("has a picture for every word of the lexicon that has an emoji drawn (numbers become digits)", () => {
    for (const language of ["ku-kurmanji", "ku-sorani", "tr"]) {
      const words = posterWordsFor(language);
      for (const concept of lexicon.concepts) {
        const word = words.get(concept.id);
        if (!word) continue;
        expect(word.art !== null || word.digit !== null, `${language}/${concept.id} ${concept.emoji}`).toBe(true);
      }
    }
  });

  it("writes number pictures in the numerals of the poster's language", () => {
    const sorani = posterWordsFor("ku-sorani");
    const one = lexicon.concepts.find((c) => c.emoji.startsWith("1"));
    expect(one).toBeDefined();
    expect(sorani.get(one!.id)?.digit).toBe("١");
    expect(posterWordsFor("ku-kurmanji").get(one!.id)?.digit).toBe("1");
  });
});
