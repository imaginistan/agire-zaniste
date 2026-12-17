/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { keyMove, swipeMove, tokenize, turn } from "@/engine/reader";

describe("reader tokens", () => {
  it("keeps every character and marks only words as tappable", () => {
    const text = "Keç şîr dide pisîkê. «Stêrk dûr in!»";
    const tokens = tokenize(text);
    expect(tokens.map((t) => t.text).join("")).toBe(text);
    expect(tokens.filter((t) => t.word).map((t) => t.text)).toEqual(["Keç", "şîr", "dide", "pisîkê", "Stêrk", "dûr", "in"]);
  });
  it("handles Arabic script, combining marks and the Persian zero-width non-joiner", () => {
    expect(tokenize("تعطي البنت القطة حليبًا.").filter((t) => t.word).map((t) => t.text)).toEqual(["تعطي", "البنت", "القطة", "حليبًا"]);
    expect(tokenize("گربه‌ها خوابند").filter((t) => t.word).map((t) => t.text)).toEqual(["گربه‌ها", "خوابند"]);
    expect(tokenize("Gav 1: Tov").filter((t) => t.word).map((t) => t.text)).toEqual(["Gav", "Tov"]);
  });
});

describe("page turning", () => {
  it("stays inside the book", () => {
    expect(turn(0, 3, "previous")).toBe(0);
    expect(turn(2, 3, "next")).toBe(2);
    expect(turn(1, 3, "next")).toBe(2);
  });
  it("mirrors swipes and arrow keys for right-to-left books", () => {
    expect(swipeMove(-80, 5, "ltr")).toBe("next");
    expect(swipeMove(-80, 5, "rtl")).toBe("previous");
    expect(swipeMove(80, 5, "rtl")).toBe("next");
    expect(swipeMove(30, 0, "ltr")).toBeNull();
    expect(swipeMove(60, 120, "ltr")).toBeNull();
    expect(keyMove("ArrowRight", "ltr")).toBe("next");
    expect(keyMove("ArrowLeft", "rtl")).toBe("next");
    expect(keyMove("ArrowRight", "rtl")).toBe("previous");
    expect(keyMove("Enter", "ltr")).toBeNull();
  });
});
