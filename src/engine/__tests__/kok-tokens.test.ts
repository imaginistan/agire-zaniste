/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { kokStylesheet } from "../kok/stylesheet";
import { KOK_CONTRAST, KOK_SEASONS, KOK_VERBS, contrast, deriveKokTokens, seasonOf } from "../kok/tokens";

const SCHEMES = [false, true];
// Hex values are rounded to 8 bits per channel, which can cost a few thousandths of a ratio.
const ROUNDING = 0.05;

describe("Kök tokens", () => {
  for (const season of KOK_SEASONS) {
    for (const dark of SCHEMES) {
      const label = `${season} ${dark ? "night" : "day"}`;
      const t = deriveKokTokens(season, dark);
      const grounds = [t["--paper"], t["--surf"]];

      it(`${label}: text inks keep their contrast on paper and surface`, () => {
        for (const ground of grounds) {
          expect(contrast(t["--ink"], ground)).toBeGreaterThanOrEqual(KOK_CONTRAST.ink - ROUNDING);
          expect(contrast(t["--ink2"], ground)).toBeGreaterThanOrEqual(KOK_CONTRAST.ink2 - ROUNDING);
          expect(contrast(t["--ink3"], ground)).toBeGreaterThanOrEqual(KOK_CONTRAST.ink3 - ROUNDING);
          expect(contrast(t["--acc"], ground)).toBeGreaterThanOrEqual(KOK_CONTRAST.accent - ROUNDING);
          expect(contrast(t["--ok"], ground)).toBeGreaterThanOrEqual(KOK_CONTRAST.status - ROUNDING);
          expect(contrast(t["--warn"], ground)).toBeGreaterThanOrEqual(KOK_CONTRAST.status - ROUNDING);
          expect(contrast(t["--edge"], ground)).toBeGreaterThanOrEqual(KOK_CONTRAST.edge - ROUNDING);
        }
      });

      it(`${label}: every verb colour is readable as text and visible as a shape`, () => {
        for (const verb of KOK_VERBS) {
          for (const ground of grounds) {
            expect(contrast(t[`--v-${verb}-t`], ground)).toBeGreaterThanOrEqual(KOK_CONTRAST.verbText - ROUNDING);
            expect(contrast(t[`--v-${verb}`], ground)).toBeGreaterThanOrEqual(KOK_CONTRAST.verbShape - ROUNDING);
          }
        }
      });

      it(`${label}: the ember button, the soil band and the input field carry readable text`, () => {
        expect(contrast(t["--ember-on"], t["--ember"])).toBeGreaterThanOrEqual(KOK_CONTRAST.emberLabel - ROUNDING);
        expect(contrast(t["--soil-ink"], t["--soil"])).toBeGreaterThanOrEqual(11 - ROUNDING);
        expect(contrast(t["--soil-2"], t["--soil"])).toBeGreaterThanOrEqual(5.2 - ROUNDING);
        expect(contrast(t["--field-ink"], t["--field"])).toBeGreaterThanOrEqual(12 - ROUNDING);
        expect(contrast(t["--field-ph"], t["--field"])).toBeGreaterThanOrEqual(4.8 - ROUNDING);
      });

      it(`${label}: every token is a six-digit hex colour`, () => {
        for (const value of Object.values(t)) expect(value).toMatch(/^#[0-9a-f]{6}$/);
      });
    }
  }

  it("day paper is light and night paper is dark, in every season", () => {
    for (const season of KOK_SEASONS) {
      expect(contrast(deriveKokTokens(season, false)["--paper"], "#000000")).toBeGreaterThan(15);
      expect(contrast(deriveKokTokens(season, true)["--paper"], "#ffffff")).toBeGreaterThan(9);
    }
  });

  it("is deterministic", () => {
    expect(deriveKokTokens("autumn", false)).toEqual(deriveKokTokens("autumn", false));
  });

  it("names the season of a date", () => {
    expect(seasonOf(new Date(2026, 2, 21))).toBe("spring");
    expect(seasonOf(new Date(2026, 6, 1))).toBe("summer");
    expect(seasonOf(new Date(2026, 10, 23))).toBe("autumn");
    expect(seasonOf(new Date(2026, 0, 5))).toBe("winter");
  });

  it("app/kok-tokens.css on disk matches the engine (run `npm run kok:tokens` after changing the study)", () => {
    const onDisk = readFileSync(fileURLToPath(new URL("../../../app/kok-tokens.css", import.meta.url)), "utf8");
    expect(onDisk).toBe(kokStylesheet());
  });
});
