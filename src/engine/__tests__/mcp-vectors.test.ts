/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { pathFileSchema, pathFromFile } from "../guided-path";

/**
 * The read-only MCP server (mcp/, docs/MCP.md) is written in Rust and prepares path files and links
 * for this app. It cannot share code with the app, so both read the same vector file: the Rust
 * crate tests its validator against it (mcp/tests/vectors.rs) and this test asserts that the app's
 * own schema agrees: every "valid" vector is accepted and read as the stated form, every
 * "invalid" one is rejected, and the link fragment is the base64url text of the very JSON the
 * schema produces.
 */
interface Vectors {
  valid: { name: string; file: unknown; normalized: unknown; fragment: string }[];
  invalid: { name: string; file: unknown }[];
}

const vectors = JSON.parse(readFileSync(fileURLToPath(new URL("../../../mcp/tests/vectors/path-files.json", import.meta.url)), "utf8")) as Vectors;
/** Ids are made by the caller; a counter gives each step its own, as the schema requires. */
function idMaker(): (prefix: "p" | "s") => string {
  let n = 0;
  return (prefix) => `${prefix}-${String(++n).padStart(8, "0")}`;
}

describe("path file vectors shared with the MCP server (mcp/tests/vectors/path-files.json)", () => {
  it("has enough vectors to mean something", () => {
    expect(vectors.valid.length).toBeGreaterThanOrEqual(15);
    expect(vectors.invalid.length).toBeGreaterThanOrEqual(50);
  });

  it("accepts every valid vector and reads it as the stated normalized form", () => {
    for (const vector of vectors.valid) {
      const parsed = pathFileSchema.safeParse(vector.file);
      expect(parsed.success, vector.name).toBe(true);
      if (!parsed.success) continue;
      expect(parsed.data, vector.name).toEqual(vector.normalized);
      const opened = pathFromFile(vector.file, 1, idMaker());
      expect(opened, `${vector.name}: pathFromFile`).toBeDefined();
      expect(opened?.steps.length, vector.name).toBe(parsed.data.steps.length);
    }
  });

  it("makes the link fragment from the JSON text the schema produces, byte for byte", () => {
    for (const vector of vectors.valid) {
      const parsed = pathFileSchema.parse(vector.file);
      const text = Buffer.from(vector.fragment, "base64url").toString("utf8");
      expect(text, vector.name).toBe(JSON.stringify(parsed));
      expect(vector.fragment, vector.name).not.toMatch(/[=+/]/);
      expect(pathFromFile(JSON.parse(text), 1, idMaker()), `${vector.name}: the decoded link opens`).toBeDefined();
    }
  });

  it("rejects every invalid vector", () => {
    for (const vector of vectors.invalid) {
      expect(pathFileSchema.safeParse(vector.file).success, vector.name).toBe(false);
      expect(pathFromFile(vector.file, 1, idMaker()), `${vector.name}: pathFromFile`).toBeUndefined();
    }
  });
});
