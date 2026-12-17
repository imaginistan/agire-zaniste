/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { createField, GLYPHS, noise1, stepField, threadPoint } from "@/engine/sanctuary-field";

describe("sanctuary field", () => {
  it("is deterministic for a seed and every glyph is a 5×5 knot grid", () => {
    const a = createField(400, 800);
    const b = createField(400, 800);
    expect(a.drops).toEqual(b.drops);
    expect(GLYPHS.every((g) => g.length === 5 && g.every((r) => r.length === 5))).toBe(true);
  });
  it("drops fall and wrap to the top, threads stay on screen", () => {
    const f = createField(400, 300);
    const before = f.drops.map((d) => d.y);
    stepField(f, 0.5);
    expect(f.drops.some((d, i) => d.y !== before[i])).toBe(true);
    for (let i = 0; i < 400; i++) stepField(f, 0.1);
    expect(f.drops.every((d) => d.y < 300 + 22 * 7)).toBe(true);
    for (const t of f.threads) for (let x = 0; x <= 1; x += 0.1) {
      const [px, py] = threadPoint(t, x);
      expect(px).toBeGreaterThanOrEqual(-0.05);
      expect(py).toBeGreaterThan(0);
      expect(py).toBeLessThan(1);
    }
  });
  it("noise is smooth and bounded", () => {
    for (let x = 0; x < 20; x += 0.37) {
      const n = noise1(x, 7);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(1);
      expect(Math.abs(noise1(x + 0.01, 7) - n)).toBeLessThan(0.1);
    }
  });
});
