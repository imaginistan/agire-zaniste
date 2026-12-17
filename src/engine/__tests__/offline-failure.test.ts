/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { isOfflineFailure } from "@/engine/offline-failure";

describe("isOfflineFailure", () => {
  it("is decided by the device being offline", () => {
    expect(isOfflineFailure(new Error("anything"), false)).toBe(true);
  });
  it("recognises a script, stylesheet or data that could not be fetched in every engine", () => {
    const chunk = new Error("Loading chunk 12 failed.");
    chunk.name = "ChunkLoadError";
    expect(isOfflineFailure(chunk, true)).toBe(true);
    expect(isOfflineFailure(new Error("Loading CSS chunk 3 failed"), true)).toBe(true);
    // Turbopack's own loader, where the engine still reports the device as online (Firefox under test).
    expect(isOfflineFailure(new Error("Failed to load chunk /_next/static/chunks/3x.js from module 64893"), true)).toBe(true);
    expect(isOfflineFailure(new TypeError("Failed to fetch"), true)).toBe(true);
    expect(isOfflineFailure(new TypeError("NetworkError when attempting to fetch resource."), true)).toBe(true);
    expect(isOfflineFailure(new TypeError("Load failed"), true)).toBe(true);
    expect(isOfflineFailure(new TypeError("Importing a module script failed."), true)).toBe(true);
    expect(isOfflineFailure(new TypeError("error loading dynamically imported module: /x.js"), true)).toBe(true);
  });
  it("leaves a real crash a crash", () => {
    expect(isOfflineFailure(new TypeError("Cannot read properties of undefined"), true)).toBe(false);
    expect(isOfflineFailure("boom")).toBe(false);
  });
});
