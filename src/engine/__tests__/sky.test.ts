/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { FRAME_MS, MAX_DPR, capDevicePixelRatio, createSkyScene, formulaY, shouldPaint, skyMode, starAlpha } from "@/engine/sky";

describe("the sky", () => {
  it("is the same scene for the same size and seed", () => {
    expect(createSkyScene(412, 860, 7)).toEqual(createSkyScene(412, 860, 7));
    expect(createSkyScene(412, 860, 7)).not.toEqual(createSkyScene(412, 860, 8));
  });

  it("scales stars with the area and formulas with the width", () => {
    const phone = createSkyScene(360, 740);
    const desk = createSkyScene(1440, 900);
    expect(phone.stars.length).toBe(Math.round((360 * 740) / 5200));
    expect(phone.formulas.length).toBe(8);
    expect(desk.formulas.length).toBe(12);
    for (const f of desk.formulas) expect(f.x).toBeGreaterThanOrEqual(0);
  });

  it("lets formulas rise and wrap below the screen, as a pure function of time", () => {
    const [f] = createSkyScene(400, 800).formulas;
    expect(formulaY(f, 800, 0)).toBeCloseTo(f.y);
    expect(formulaY(f, 800, 1)).toBeCloseTo(f.y - f.speed);
    const late = formulaY(f, 800, 10_000);
    expect(late).toBeGreaterThanOrEqual(-20);
    expect(late).toBeLessThan(820);
  });

  it("twinkles stars within a soft range", () => {
    const star = { x: 0, y: 0, size: 1, phase: 0 };
    for (const t of [0, 1, 2.5, 100]) {
      expect(starAlpha(star, t)).toBeGreaterThanOrEqual(0);
      expect(starAlpha(star, t)).toBeLessThanOrEqual(0.7);
    }
  });

  it("never paints more than 1.5 device pixels per CSS pixel", () => {
    expect(MAX_DPR).toBe(1.5);
    expect(capDevicePixelRatio(3)).toBe(1.5);
    expect(capDevicePixelRatio(1)).toBe(1);
    expect(capDevicePixelRatio(undefined)).toBe(1);
    expect(capDevicePixelRatio(0)).toBe(1);
  });

  it("paints about 30 frames a second", () => {
    expect(Math.round(1000 / FRAME_MS)).toBe(30);
    expect(shouldPaint(1000, 0)).toBe(true);
    expect(shouldPaint(1010, 1000)).toBe(false);
    expect(shouldPaint(1034, 1000)).toBe(true);
  });

  it("stands still for reduced motion or data saving", () => {
    expect(skyMode({ reducedMotion: false, saveData: false })).toBe("animate");
    expect(skyMode({ reducedMotion: true, saveData: false })).toBe("still");
    expect(skyMode({ reducedMotion: false, saveData: true })).toBe("still");
  });
});
