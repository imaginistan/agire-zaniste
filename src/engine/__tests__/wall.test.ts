/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { dayKey, emptyDay, mergeDays, parseDay, outsidePurpose, recentKeys, sentPurpose, summarise } from "@/engine/wall";
import { UI_LOCALES } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";

describe("transparent wall", () => {
  it("names days in the device's own calendar, today first", () => {
    expect(dayKey(new Date(2026, 10, 9, 23, 59))).toBe("wall:2026-11-09");
    expect(recentKeys(new Date(2026, 2, 1, 8), 3)).toEqual(["wall:2026-03-01", "wall:2026-02-28", "wall:2026-02-27"]);
  });

  it("reads a stored day defensively", () => {
    expect(parseDay(undefined)).toEqual(emptyDay());
    expect(parseDay("nonsense")).toEqual(emptyDay());
    expect(parseDay({ read: -4, sent: null, outside: { "a.example": "many", "b.example": 2.9, "": 5 }, blocked: [] })).toEqual({ read: 0, sent: {}, outside: { "b.example": 2 }, blocked: {} });
    expect(parseDay({ v: 1, read: 12, sent: { "/api/credentials/sign": 1 }, outside: {}, blocked: { "tracker.example": 3 } })).toEqual({ read: 12, sent: { "/api/credentials/sign": 1 }, outside: {}, blocked: { "tracker.example": 3 } });
  });

  it("adds days together", () => {
    const week = mergeDays([
      { read: 5, sent: { "/api/studio/generate": 1 }, outside: { "localhost:11434": 2 }, blocked: {} },
      { read: 7, sent: { "/api/studio/generate": 2 }, outside: { "localhost:11434": 1, "huggingface.co": 4 }, blocked: { "x.example": 1 } },
    ]);
    expect(week).toEqual({ read: 12, sent: { "/api/studio/generate": 3 }, outside: { "localhost:11434": 3, "huggingface.co": 4 }, blocked: { "x.example": 1 } });
  });

  it("says plainly whether the app stayed home", () => {
    const quiet = summarise({ read: 40, sent: {}, outside: {}, blocked: { "tracker.example": 2 } });
    expect(quiet.stayedHome).toBe(true);
    expect(quiet.blockedTotal).toBe(2);
    const busy = summarise({ read: 1, sent: { "/b": 1, "/a": 1, "/c": 5 }, outside: { "b.example": 1, "a.example": 9 }, blocked: {} });
    expect(busy.stayedHome).toBe(false);
    expect(busy.outsideTotal).toBe(10);
    expect(busy.outside.map((l) => l.name)).toEqual(["a.example", "b.example"]);
    expect(busy.sent.map((l) => l.name)).toEqual(["/c", "/a", "/b"]);
    expect(busy.sentTotal).toBe(7);
  });

  it("explains every path the app itself sends to, in every language", () => {
    expect(sentPurpose("/api/credentials/sign")).toBe("wall.sent.sign");
    expect(sentPurpose("/api/studio/publish")).toBe("wall.sent.studio");
    expect(sentPurpose("/api/unlock")).toBe("wall.sent.unlock");
    expect(sentPurpose("/api/unknown")).toBeNull();
    const keys = Object.keys(getMessages("en")).filter((k) => k.startsWith("wall."));
    expect(keys.length).toBe(17);
    for (const locale of UI_LOCALES) for (const key of keys) expect(getMessages(locale)[key], `${locale} ${key}`).toBeTruthy();
  });
  it("names a connection to the person's own model account by its purpose, and leaves other hosts as they are", () => {
    expect(outsidePurpose("openrouter.ai")).toBe("wall.outside.openrouter");
    expect(outsidePurpose("example.org")).toBeNull();
  });
});
