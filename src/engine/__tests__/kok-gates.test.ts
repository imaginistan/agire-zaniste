/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import en from "@messages/en.json";
import { GATE_PLACES, GROWING_PLACES, KOK_GATES, foldForSearch, gateOfPath, isGrowingLocale, isGrowingPlace, isKokGate, placesFor, searchItems } from "../kok/gates";

describe("Kök gates", () => {
  it("has five gates and knows them by name", () => {
    expect(KOK_GATES).toHaveLength(5);
    expect(isKokGate("learn")).toBe(true);
    expect(isKokGate("sell")).toBe(false);
  });

  it("puts every place behind exactly one gate, under a title that exists", () => {
    const paths = KOK_GATES.flatMap((gate) => GATE_PLACES[gate].map((place) => place.path));
    expect(new Set(paths).size).toBe(paths.length);
    for (const gate of KOK_GATES) {
      expect(GATE_PLACES[gate].length).toBeGreaterThan(0);
      for (const place of GATE_PLACES[gate]) expect((en as Record<string, string>)[place.titleKey]).toBeTruthy();
    }
  });

  it("knows which gate owns a page, so the bars can show where a person is", () => {
    expect(gateOfPath("/tr")).toBeUndefined();
    expect(gateOfPath("/tr/gate/teach")).toBe("teach");
    expect(gateOfPath("/tr/gate/sell")).toBeUndefined();
    expect(gateOfPath("/tr/learn/ku-kurmanji")).toBe("learn");
    expect(gateOfPath("/tr/learn/ku-kurmanji/3-6/colors?x=1")).toBe("learn");
    expect(gateOfPath("/ku-kurmanji/library/book-1")).toBe("learn");
    expect(gateOfPath("/en/academy/record")).toBe("learn");
    expect(gateOfPath("/en/lab")).toBe("make");
    expect(gateOfPath("/en/poster/tr")).toBe("make");
    expect(gateOfPath("/en/record")).toBe("share");
    expect(gateOfPath("/en/cira")).toBe("share");
    expect(gateOfPath("/en/studio")).toBe("teach");
    expect(gateOfPath("/en/teacher/verify")).toBe("teach");
    expect(gateOfPath("/en/translate")).toBe("develop");
    expect(gateOfPath("/en/settings")).toBe("develop");
    expect(gateOfPath("/en/credits")).toBe("develop");
    // A prefix is a whole segment: /radio is not /radiology.
    expect(gateOfPath("/en/radiology")).toBeUndefined();
  });

  it("names a place only where its words are translated", () => {
    const none = () => false;
    expect(placesFor("share", none).map((p) => p.path)).not.toContain("/record");
    expect(placesFor("develop", none).map((p) => p.path)).not.toContain("/translate");
    expect(placesFor("develop", none).map((p) => p.path)).not.toContain("/credits");
    expect(placesFor("develop", () => true).map((p) => p.path)).toContain("/credits");
    expect(placesFor("share", () => true).map((p) => p.path)).toContain("/record");
    expect(placesFor("develop", () => true).map((p) => p.path)).toContain("/translate");
    for (const gate of KOK_GATES) expect(placesFor(gate, none).length).toBeGreaterThan(0);
  });

  it("names one place for the learning record: the record where it is translated, the level certificate where it is not", () => {
    expect(placesFor("share", () => true).map((p) => p.path)).toEqual(["/cira", "/record"]);
    expect(placesFor("share", () => false).map((p) => p.path)).toEqual(["/cira", "/diploma"]);
  });

  it("search forgives case and missing accents and needs every word", () => {
    const items = [
      { title: "Pisîka biçûk û stêrk", href: "/a", where: "Kurmancî" },
      { title: "Mevsimler neden olur?", href: "/b", where: "Türkçe" },
    ];
    expect(foldForSearch("ÇİÇEK")).toBe("cicek");
    expect(searchItems(items, "pisika sterk").map((i) => i.href)).toEqual(["/a"]);
    expect(searchItems(items, "mevsim kış")).toEqual([]);
    expect(searchItems(items, "   ")).toEqual([]);
    // Extra keywords find an item whose title is in another script.
    expect(searchItems([{ title: "سۆرانی", href: "/s", where: "", keywords: "ku sorani" }], "Soranî").map((i) => i.href)).toEqual(["/s"]);
  });

  it("English, Kurmanji and Turkish are complete; the other interface languages say they are growing", () => {
    expect(["en", "ku-kurmanji", "tr"].map(isGrowingLocale)).toEqual([false, false, false]);
    expect(["ku-sorani", "ku-zazaki", "ar", "fa"].map(isGrowingLocale)).toEqual([true, true, true, true]);
  });
});

describe("places that are still growing", () => {
  it("the game maker and the media studio are marked, on the Make gate, and the lab is not", () => {
    expect(GROWING_PLACES).toEqual(["/game-maker", "/media-studio"]);
    expect(isGrowingPlace("/game-maker")).toBe(true);
    expect(isGrowingPlace("/media-studio")).toBe(true);
    expect(isGrowingPlace("/lab")).toBe(false);
    const make = GATE_PLACES.make.map((place) => place.path);
    for (const path of GROWING_PLACES) expect(make).toContain(path);
  });
});
