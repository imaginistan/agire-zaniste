/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { describe, expect, it } from "vitest";
import { accessToken, codesIn, hasAccessCookie, matchAccessCode } from "@/lib/access/access-code";

describe("several access codes in one setting", () => {
  it("reads a comma-separated list and ignores spaces and empty entries", () => {
    expect(codesIn(" first-code , second-code ,, ")).toEqual(["first-code", "second-code"]);
    expect(codesIn("only-code")).toEqual(["only-code"]);
    expect(codesIn(" , ")).toEqual([]);
  });

  it("opens for each listed code and for nothing else", async () => {
    const setting = "first-code,second-code";
    expect(await matchAccessCode("first-code", setting)).toBe("first-code");
    expect(await matchAccessCode("second-code", setting)).toBe("second-code");
    expect(await matchAccessCode("first-code,second-code", setting)).toBeNull();
    expect(await matchAccessCode("third-code", setting)).toBeNull();
    expect(await matchAccessCode("", setting)).toBeNull();
  });

  it("accepts the cookie of any listed code, and stops when the code is removed", async () => {
    const cookie = await accessToken("second-code");
    expect(await hasAccessCookie(cookie, "first-code,second-code")).toBe(true);
    expect(await hasAccessCookie(cookie, "first-code")).toBe(false);
    expect(await hasAccessCookie(undefined, "first-code,second-code")).toBe(false);
    expect(await hasAccessCookie("forged", "first-code,second-code")).toBe(false);
  });
});
