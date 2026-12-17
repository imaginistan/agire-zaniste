/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "../../../proxy";

const ask = (path: string) => proxy(new NextRequest(`https://school.example${path}`));

describe("old addresses with an age folder", () => {
  beforeEach(() => vi.stubEnv("ACCESS_CODE", ""));
  afterEach(() => vi.unstubAllEnvs());

  it("lead permanently to the lesson without the folder, keeping the query", async () => {
    const response = await ask("/tr/learn/ku-kurmanji/7-10/reng?from=bookmark");
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("https://school.example/tr/learn/ku-kurmanji/reng?from=bookmark");
  });

  it("lead the folder's own address to the language's list", async () => {
    const response = await ask("/en/learn/ku-kurmanji/3-6");
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("https://school.example/en/learn/ku-kurmanji");
  });

  it("lead an old lesson file to the file where it moved", async () => {
    const response = await ask("/content/lessons/ku-kurmanji/11-15/guhertinen-madde.json");
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("https://school.example/content/lessons/ku-kurmanji/guhertinen-madde.json");
  });

  it("do not send an address of the new shape anywhere", async () => {
    for (const path of ["/en/learn/ku-kurmanji", "/en/learn/ku-kurmanji/reng", "/content/lessons/ku-kurmanji/reng.json"]) {
      const response = await ask(path);
      expect(response.status, path).toBe(200);
      expect(response.headers.get("location"), path).toBeNull();
    }
  });

  it("stay behind the private-test gate when there is one: an unlocked visit is needed first", async () => {
    vi.stubEnv("ACCESS_CODE", "test-code-for-the-gate");
    const response = await ask("/tr/learn/ku-kurmanji/7-10/reng");
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/unlock");
  });
});
