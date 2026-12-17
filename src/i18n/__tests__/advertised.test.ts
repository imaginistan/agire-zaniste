/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { OWN_ACCOUNT_OFFERED, bookContributionTranslated, creditRefusalTranslated, creditsAdvertised, ownAccountAdvertised, wallPurposeTranslated, workbenchAdvertised } from "@/i18n/advertised";
import { UI_LOCALES } from "@/i18n/config";
import { isTranslatedIn, type Messages } from "@/i18n/messages";

const dir = join(process.cwd(), "messages");
const load = (file: string) => JSON.parse(readFileSync(join(dir, file), "utf8")) as Messages;
const en = load("en.json");

describe("the translator's workbench is advertised only where it is translated", () => {
  it("the three complete languages advertise everything that is offered; the growing ones once their native text is there", () => {
    for (const locale of ["en", "tr", "ku-kurmanji"] as const) {
      expect([locale, workbenchAdvertised(locale), ownAccountAdvertised(locale), bookContributionTranslated(locale), wallPurposeTranslated(locale)]).toEqual([locale, true, OWN_ACCOUNT_OFFERED, true, true]);
    }
    for (const locale of UI_LOCALES.filter((l) => l !== "en" && l !== "tr" && l !== "ku-kurmanji")) {
      // Each of these turns true by itself once messages/<locale>.json carries the native text.
      const own = load(`${locale}.json`);
      expect([locale, workbenchAdvertised(locale)]).toEqual([locale, isTranslatedIn(own, en, "translate.")]);
      expect([locale, ownAccountAdvertised(locale)]).toEqual([locale, OWN_ACCOUNT_OFFERED && isTranslatedIn(own, en, "settings.ai.preset.") && isTranslatedIn(own, en, "settings.ai.or.")]);
    }
  });

  it("the links to the credits page and the refusal sentences follow the same rule", () => {
    for (const locale of ["en", "tr"] as const) expect([locale, creditsAdvertised(locale), creditRefusalTranslated(locale)]).toEqual([locale, true, true]);
    for (const locale of UI_LOCALES.filter((l) => l !== "en" && l !== "tr")) {
      const own = load(`${locale}.json`);
      expect([locale, creditsAdvertised(locale)]).toEqual([locale, isTranslatedIn(own, en, "credits.") && isTranslatedIn(own, en, "attribution.")]);
      expect([locale, creditRefusalTranslated(locale)]).toEqual([locale, isTranslatedIn(own, en, "attribution.problem.")]);
    }
    expect(creditsAdvertised("ar")).toBe(false);
  });

  it("no locale file carries a key English no longer has", () => {
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const own = load(file);
      expect([file, Object.keys(own).filter((k) => !k.startsWith("_") && !(k in en))]).toEqual([file, []]);
    }
  });
});
