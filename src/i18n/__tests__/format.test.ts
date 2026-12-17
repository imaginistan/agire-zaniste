/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { bcp47Of, formatDate, intlTagFor } from "@/i18n/format";
import { languages } from "@/content/registry";
import { UI_LOCALES } from "@/i18n/config";

describe("locale-aware dates", () => {
  it("agrees with the language registry for every interface locale that is also a learnable language", () => {
    for (const locale of UI_LOCALES) {
      const entry = languages.find((l) => l.code === locale);
      if (entry) expect(bcp47Of(locale)).toBe(entry.bcp47);
    }
  });
  it("takes the BCP 47 tag from the interface locale table", () => {
    expect(bcp47Of("ku-sorani")).toBe("ckb");
    expect(bcp47Of("ku-zazaki")).toBe("zza");
    expect(bcp47Of("ku-kurmanji")).toBe("kmr");
    expect(bcp47Of("tr")).toBe("tr");
  });
  it("never reduces Sorani or Zazaki to plain \"ku\"", () => {
    expect(intlTagFor("ku-sorani")).toBe("ckb");
    expect(intlTagFor("ku-zazaki")).not.toBe("ku");
  });
  it("writes a numeric date, not English month names, when Intl does not know the language", () => {
    if (intlTagFor("ku-zazaki") === null) expect(formatDate("2026-11-13T12:00:00Z", "ku-zazaki")).toMatch(/^2026-11-1[23]$/);
  });
  it("uses the interface language's own words and digits", () => {
    expect(formatDate("2026-11-13T12:00:00Z", "tr")).toBe("13 Kasım 2026");
    expect(formatDate("2026-11-13T12:00:00Z", "ar")).toMatch(/[٠-٩]/);
    expect(formatDate("not a date", "tr")).toBe("");
  });
});
