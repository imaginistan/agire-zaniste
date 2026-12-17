/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { languages } from "@/content/registry";
import { levelSaveState, scriptChoiceLanguage } from "@/engine/menu-choices";
import { UI_LOCALES } from "@/i18n/config";

describe("the script choice is offered only where a language has two scripts", () => {
  it("the learned language wins when it has two scripts", () => {
    expect(scriptChoiceLanguage(languages, "ku-kurmanji", "tr")).toBe("ku-kurmanji");
    expect(scriptChoiceLanguage(languages, "ku-sorani", "ku-kurmanji")).toBe("ku-sorani");
  });

  it("otherwise the interface language, when it has two", () => {
    expect(scriptChoiceLanguage(languages, "tr", "ku-sorani")).toBe("ku-sorani");
    expect(scriptChoiceLanguage(languages, undefined, "ku-kurmanji")).toBe("ku-kurmanji");
  });

  it("and nothing when neither has", () => {
    expect(scriptChoiceLanguage(languages, "tr", "en")).toBeUndefined();
    expect(scriptChoiceLanguage(languages, undefined, "ar")).toBeUndefined();
    expect(scriptChoiceLanguage(languages, "xx-none", "fa")).toBeUndefined();
  });

  it("agrees with the registry for every pair of languages", () => {
    const withTwo = languages.filter((l) => l.altScript).map((l) => l.code);
    for (const learning of [undefined, ...languages.map((l) => l.code)]) {
      for (const locale of UI_LOCALES) {
        const expected = (learning && withTwo.includes(learning) ? learning : undefined) ?? (withTwo.includes(locale) ? locale : undefined);
        expect(scriptChoiceLanguage(languages, learning, locale)).toBe(expected);
      }
    }
  });
});

describe("how much of a level is saved on the device", () => {
  const keys = ["ku-kurmanji/a", "ku-kurmanji/b", "ku-kurmanji/c"];
  it("none, partly and done", () => {
    expect(levelSaveState(keys, new Set())).toEqual({ state: "none", saved: 0, total: 3 });
    expect(levelSaveState(keys, new Set(["ku-kurmanji/b"]))).toEqual({ state: "partly", saved: 1, total: 3 });
    expect(levelSaveState(keys, new Set(keys))).toEqual({ state: "done", saved: 3, total: 3 });
  });
  it("lessons of other levels and languages do not count", () => {
    expect(levelSaveState(keys, new Set(["ku-sorani/a", "ku-kurmanji/z"]))).toEqual({ state: "none", saved: 0, total: 3 });
  });
  it("an empty level is never called done", () => {
    expect(levelSaveState([], new Set(["ku-kurmanji/a"])).state).toBe("none");
  });
});
