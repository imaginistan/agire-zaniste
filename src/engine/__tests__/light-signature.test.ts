/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { describe, expect, it } from "vitest";
import { sha256Hex } from "@/credentials/encoding";
import { SIGNATURE_SIZE, lightSignature, sameSignature } from "@/engine/light-signature";

const hex = (seed: number) => Array.from({ length: 32 }, (_, i) => ((seed * 31 + i * 17 + ((seed >> 3) ^ i) * 7) & 255).toString(16).padStart(2, "0")).join("");

describe("light signature", () => {
  it("is an 8 × 8 grid whose lights are unlit, dim or bright", () => {
    const grid = lightSignature(hex(1));
    expect(grid).toHaveLength(SIGNATURE_SIZE);
    for (const row of grid) {
      expect(row).toHaveLength(SIGNATURE_SIZE);
      for (const light of row) expect([0, 1, 2]).toContain(light);
    }
  });

  it("follows the prototype: a digit above 10 is bright, above 5 dim, otherwise unlit", () => {
    const digits = "0123456789abcdef".repeat(4);
    const grid = lightSignature(digits).flat();
    expect(grid.slice(0, 16)).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
  });

  it("gives the same grid for the same digest, every time", () => {
    expect(lightSignature(hex(7))).toEqual(lightSignature(hex(7)));
    expect(sameSignature(hex(7), hex(7))).toBe(true);
  });

  it("gives visibly different grids for different digests", async () => {
    const seen = new Set<string>();
    for (let n = 0; n < 2000; n++) seen.add(lightSignature(await sha256Hex(`package ${n}`)).join("|"));
    expect(seen.size).toBe(2000);
    expect(sameSignature(hex(1), hex(2))).toBe(false);
  });

  it("refuses anything that is not a SHA-256 digest", () => {
    expect(() => lightSignature("abc")).toThrow();
    expect(() => lightSignature("G".repeat(64))).toThrow();
    expect(() => lightSignature(hex(1).toUpperCase())).toThrow();
  });
});
