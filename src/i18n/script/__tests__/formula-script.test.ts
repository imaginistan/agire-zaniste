/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { getLanguage } from "@/content/registry";
import { convertText } from "@/i18n/script/lesson-script";

describe("script conversion around formulas", () => {
  const kurmanji = getLanguage("ku-kurmanji")!;

  it("converts the words but never the TeX or its digits", () => {
    const text = "Leza deng $v \\approx 340\\ \\mathrm{m/s}$ e 5.";
    const arabic = convertText(text, kurmanji, "alt");
    expect(arabic).toContain("$v \\approx 340\\ \\mathrm{m/s}$");
    expect(arabic).not.toContain("Leza");
    const display = convertText("Hêz $$F = m \\cdot a$$", kurmanji, "alt");
    expect(display).toContain("$$F = m \\cdot a$$");
  });

  it("leaves text without a formula exactly as it was converted before", () => {
    expect(convertText("5 $ and 10 $ ?", kurmanji, "primary")).toBe("5 $ and 10 $ ?");
    expect(convertText("Hêz", kurmanji, "alt")).not.toBe("Hêz");
  });
});
