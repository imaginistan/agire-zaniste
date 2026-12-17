/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import en from "@messages/en.json";
import { AppError, ERROR_CODES, codeFromStatus, codeOf, describeError, describeErrorLine } from "@/lib/errors";
import { createTranslator } from "@/i18n/messages";

const t = createTranslator(en as Record<string, string>);

describe("user-facing errors", () => {
  it("has an interface message for every error code", () => {
    for (const code of ERROR_CODES) expect(en, code).toHaveProperty(`error.${code}`);
  });
  it("turns an AppError into its translated message and never shows the English text", () => {
    const e = new AppError("endpointStatus", "local endpoint returned 502", { status: 502 });
    expect(describeError(e, t)).toBe("The AI endpoint answered with an error (502).");
    expect(describeError(new Error("boom"), t)).toBe(en["error.generic"]);
  });
  it("maps HTTP statuses of our own routes to codes", () => {
    expect(codeFromStatus(413)).toBe("tooLarge");
    expect(codeFromStatus(429)).toBe("rateLimited");
    expect(codeFromStatus(503)).toBe("notConfigured");
    expect(codeFromStatus(502)).toBe("server");
    expect(codeOf(new TypeError("Failed to fetch"))).toBe("network");
  });
  it("keeps the field path of a Zod issue and translates the reason", () => {
    expect(describeErrorLine("items.2.options: option ids must be unique", t)).toBe(`items.2.options: ${en["issue.options"]}`);
    expect(describeErrorLine("title: Invalid input: expected string, received number", t)).toBe(`title: ${en["issue.invalid"]}`);
    expect(describeErrorLine("error.structuredFormat", t)).toBe(en["error.structuredFormat"]);
  });
});
