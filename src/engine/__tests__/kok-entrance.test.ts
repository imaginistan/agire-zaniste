/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { UI_LOCALES } from "@/i18n/config";
import { ENTRANCE_ORDER, entranceDecision, entranceLanguages, isEntranceLocale, nextRoot } from "@/engine/kok/entrance";

describe("the language entrance", () => {
  it("offers every interface language once; English, Kurmanji and Turkish are complete, the four others growing", () => {
    expect([...ENTRANCE_ORDER].sort()).toEqual([...UI_LOCALES].sort());
    const states = Object.fromEntries(entranceLanguages().map((l) => [l.code, l.state]));
    expect(states).toEqual({ "ku-kurmanji": "full", "ku-sorani": "grow", "ku-zazaki": "grow", tr: "full", en: "full", ar: "grow", fa: "grow" });
  });

  it("asks only at the bare address, and only a device with no choice kept", () => {
    expect(entranceDecision("/", null, "tr")).toEqual({ kind: "entrance", highlighted: "tr" });
    expect(entranceDecision("/", null, "de")).toEqual({ kind: "entrance", highlighted: "ku-kurmanji" });
    expect(entranceDecision("/", "ku-kurmanji", "tr")).toEqual({ kind: "go", href: "/ku-kurmanji" });
    expect(entranceDecision("/", "something-else", "tr")).toEqual({ kind: "entrance", highlighted: "tr" });
    for (const path of ["/tr", "/ku-kurmanji/learn", "/ar/gate/learn"]) expect(entranceDecision(path, null, "tr")).toEqual({ kind: "none" });
  });

  it("knows its locales", () => {
    expect(isEntranceLocale("fa")).toBe(true);
    expect(isEntranceLocale("de")).toBe(false);
    expect(isEntranceLocale(null)).toBe(false);
  });

  it("walks the roots with the arrow keys and wraps around", () => {
    expect(nextRoot(0, "ArrowDown", 7)).toBe(1);
    expect(nextRoot(6, "ArrowRight", 7)).toBe(0);
    expect(nextRoot(0, "ArrowUp", 7)).toBe(6);
    expect(nextRoot(-1, "ArrowLeft", 7)).toBe(6);
    expect(nextRoot(-1, "ArrowDown", 7)).toBe(0);
    expect(nextRoot(2, "Enter", 7)).toBeNull();
  });
});
