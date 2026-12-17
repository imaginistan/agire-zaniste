/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { settleWithin, speechBudgetMs } from "@/lib/audio/player";

afterEach(() => vi.useRealTimers());

describe("settleWithin", () => {
  it("returns the value when the promise settles in time", async () => {
    await expect(settleWithin(Promise.resolve("done"), 1_000, "late")).resolves.toBe("done");
  });

  it("falls back when the promise never settles, so a tap always finishes", async () => {
    vi.useFakeTimers();
    const pending = settleWithin(new Promise<string>(() => undefined), 300, "late");
    await vi.advanceTimersByTimeAsync(300);
    await expect(pending).resolves.toBe("late");
  });

  it("passes errors through", async () => {
    await expect(settleWithin(Promise.reject(new Error("x")), 1_000, "late")).rejects.toThrow("x");
  });
});

describe("speechBudgetMs", () => {
  it("grows with the text and is capped", () => {
    expect(speechBudgetMs("")).toBe(2_000);
    expect(speechBudgetMs("Sêv sor e")).toBeGreaterThan(2_000);
    expect(speechBudgetMs("x".repeat(10_000))).toBe(20_000);
  });
});
